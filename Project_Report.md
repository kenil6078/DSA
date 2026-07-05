# Systems Audit & Comprehensive QA Verification Blueprint

This document represents a thorough, code-level systems audit and manual QA verification blueprint for the East Coast Lubricant e-commerce platform. It is based on a direct review of the FastAPI backend codebase, mapping out actual database schemas, DTO structures, and background workers, while exposing critical system mismatches and un-implemented code stubs.

---

## Executive Summary of Findings

Our deep-dive code audit reveals that several critical integrations and notification layers are **partially stubbed out, hardcoded, or entirely missing** in the active codebase. 

### 🚨 Critical System Gaps Found:
1. **SMS OTP & Verification Links (Item 1)**: SMS delivery is entirely un-implemented. Verification is exclusively done via 6-digit numeric codes sent over Microsoft Entra ID Graph mailer. Expiration links are not used.
2. **Commission Structure Discrepancy (Item 2)**: The codebase calculates commission strictly per *order history* (1st order = $0.40/L, subsequent orders = $0.20/L) rather than checking if a dealer has crossed a cumulative 700L threshold across multiple orders.
3. **Logistics & Delivery API (Item 3)**: Third-party carrier APIs (UPS, FedEx, etc.) are un-integrated. The system relies entirely on manual data entry of tracking information in the `shipments` table.
4. **Order Status Change Notifications (Item 4)**: There are no automated emails or webhooks triggered when an order is updated (e.g., changing from `PLACED` to `SHIPPED`). Status changes are written only to a database audit log (`order_status_history`).
5. **Stubbed Order Confirmations (Item 5)**: The Celery task `send_order_confirmation_email_task` is a **TODO stub** that does not execute a lookup or send emails.
6. **Security & Profile Gaps (Item 6)**: There is no logged-in "Change Password" endpoint requiring current password validation. Sensitive PII (plain text emails) is logged directly into server logs upon password resets.
7. **CRM & Zoho Integrations (Items 7 & 8)**: CRM lead mapping, duplicate checking, Zoho webhook triggers, and automation pipelines are **entirely missing** from the codebase.
8. **Dashboard & UI Data Gaps (Items 10 & 12)**: The database contains the necessary fields for referrals (`users.how_found` and `users.sales_rep_id`), but the API response DTOs completely omit them, causing blank profiles in both customer and admin panels.
9. **Admin Report Failures (Item 11)**: Dates are passed directly to `datetime` query inputs. If the frontend passes `YYYY-MM-DD`, a **422 Validation Error** is thrown, causing the Admin Reports page to display as completely blank.

---

## Detailed QA Protocols & System Audits

### 1. Verification OTP (Email vs. Text)

#### THE QA PROTOCOL
1. Open the Customer Registration panel.
2. Enter signup details and submit the form.
3. Check the backend server logs for the generated OTP (or check the API response if `OTP_RETURN_IN_RESPONSE=true` is active in development).
4. Enter the correct OTP inside the 10-minute window on the UI verification screen. Verify successful account activation.
5. Attempt registration again. Enter an incorrect OTP 5 times consecutively.
6. Attempt a 6th entry and verify that a `VALIDATION_ERROR` or lockout occurs, forcing a new OTP request.
7. Wait 10 minutes and attempt to submit the first OTP. Verify that verification fails due to expiration.
8. Click "Resend OTP" within 60 seconds of registration and verify that the UI blocks the action, enforcing the cooldown limit.

#### EXPECTED BEHAVIOR
* **UI**: Flips from registration form to a 6-digit verification code screen. Displays a countdown timer.
* **Database**: Creates a row in `users` with `is_active = false` and `email_verified = false`. Upon verification, fields flip to `is_active = true` and `email_verified = true`.
* **OTP Storage**: Stores a SHA256 hashed representation of the code inside Redis (or in-memory fallback) under the key `otp:register:<email>` with a strict TTL of 600 seconds (10 minutes).
* **Email Dispatch**: Microsoft Graph API sends a styled transactional HTML email via `send_otp_email` (`app/modules/email/email_service.py`).

#### CRITICAL EDGE CASES / HIDDEN ISSUES
* **PII Leakage in Redis/Mem**: Ensure plaintext OTPs are never stored or logged. The codebase correctly hashes OTPs via `hashlib.sha256(otp.encode("utf-8")).hexdigest()` before saving to memory/Redis.
* **SMS Integration is Empty**: Although the prompt requests text verification, the code **only contains email dispatch**. SMS is a major gap.
* **Email Cooldown Bypass**: If a client bypasses the frontend and directly hits `POST /auth/resend-otp` within 60 seconds, `can_resend()` correctly checks the Redis key `otp:resend:register:<email>` and blocks the duplicate request, mitigating spam.
* **Registration Residual Cleanup**: If a user abandons registration midway and signs up again later with the same email, the system safely performs a hard delete via `hard_delete_user` on the unverified record, preventing duplicate email crashes.

---

### 2. Commission Structure Boundaries

#### THE QA PROTOCOL
1. Register a new customer user and assign them to a specific Sales Rep (`users.sales_rep_id = <rep_id>`).
2. Create an order with a total oil volume of **700 Liters** (e.g., 35 boxes of 20L pails). Submit the order.
3. Navigate to the Admin Sales Rep panel and request the commission summary endpoint: `GET /api/v1/sales-reps/<rep_id>/commission-summary`. Verify that the calculated commission is $280.00 ($0.40/L * 700L).
4. Place a second order for **1 Liter** for the same customer.
5. Fetch the commission summary again. Verify that the outstanding commission is $280.20 ($280.00 + $0.20/L * 1L).
6. Place an order for **1,000 Liters** as the *first* order for a customer. Fetch the commission summary.
7. Verify that the system correctly splits the calculation: **700L** calculated at $0.40/L ($280.00) and **300L** calculated at $0.20/L ($60.00), for a total of $340.00.

#### EXPECTED BEHAVIOR
* **Database**: Liters are calculated dynamically from variants and order quantities using the SQLAlchemy expression `quantity * units_per_pack * numeric_part_of_pack_size`.
* **API Results**: Commission values are formatted as precise `Decimal` types, quantized to 2 decimal places (`Decimal("0.01")`).

#### CRITICAL EDGE CASES / HIDDEN ISSUES
* **🚨 CRITICAL CODE DISCREPANCY**: The active backend code (`app/modules/sales_reps/sales_reps_service.py`) **does not calculate commissions based on liter volume thresholds**! Instead, lines 208-212 calculate commission based on **orders**:
  ```python
  # 1st order earns $0.40/L; every subsequent order earns $0.20/L
  commission_owed = _money(
      sum(
          r.order_liters * (COMMISSION_RATE_FIRST_ORDER if i == 0 else COMMISSION_RATE_SUBSEQUENT)
          for i, r in enumerate(order_rows)
      )
  )
This is a massive logic mismatch. If the first order is only 5L and the second order is 1000L, the rep is incorrectly credited $0.40/L on the 5L order ($2.00) and $0.20/L on the 1000L order ($200.00), losing a significant amount of commission.

Rounding and Pack Size Extraction: The codebase extracts the numeric liter amount from strings (e.g., extracting 20 from "20L") using regex: regexp_replace(pack_size_col, r"[^0-9.]", "", "g"). If a pack size is formatted without numeric pails (e.g. "Bulk" or "Pail" without digits), it returns NULL and defaults the liters to 0.00, causing reps to lose all credit.

Race Condition on Concurrency: If multiple orders are placed simultaneously, row_number() over (partition by sales_rep_id order by created_at.asc()) is used to rank orders. Under high concurrent placement, orders might share the exact same timestamp down to the microsecond, causing unpredictable ranking and incorrect calculations.

3. Third-Party Delivery Integration
THE QA PROTOCOL
In the Admin Dashboard, select a confirmed order and click "Fulfill / Create Shipment".

Enter the warehouse ID, carrier (e.g., "FedEx"), service level (e.g., "Ground"), and quantity of items to ship.

Submit the shipment form.

Verify that a new shipment is registered in the database.

Attempt to create a second shipment for the same order and input quantities that exceed the remaining unshipped items in the order.

Verify that the API rejects the request with a ValidationError (422) stating Shipment quantity exceeds remaining order item quantity.

Retrieve the order tracking endpoint as a customer: GET /api/v1/orders/<order_id>/shipments. Verify that tracking links and carriers are correctly formatted and display on the customer dashboard.

EXPECTED BEHAVIOR
Database: Registers a record in shipments linked to orders.id, and records corresponding rows in shipment_items.

Fulfillment Transition: Automatically updates the order's fulfillment_status to PARTIAL (if some items remain unshipped) or FULFILLED (once all items are shipped and delivered).

CRITICAL EDGE CASES / HIDDEN ISSUES
🚨 INTEGRATION GAPS: There is no live integration with carrier APIs (Canada Post, FedEx, UPS, or Shippo). The system operates entirely on manual database records:

Python
carrier=data.carrier,
service_level=data.service_level,
tracking_number=data.tracking_number,
tracking_url=data.tracking_url
If an administrator inputs a bad tracking URL, the customer will be directed to a broken link.

Null Address Snapshot: Shipment creation pulls the shipping address directly from order.shipping_address_snapshot. If the order was created without a snapshot (due to database migration anomalies or legacy test data), shipment creation will fail with a database integrity error.

4. Order Status & Tracking Injection
THE QA PROTOCOL
Create a customer order. The order starts with status = PENDING.

As an Admin, execute PATCH /api/v1/orders/<order_id> to transition the order from PENDING to CONFIRMED.

Check the database order_status_history table and verify that an audit row is written recording the transition.

Update the status again from CONFIRMED to DISPATCHED (Shipped) and provide a manual tracking URL.

Log in to the Customer dashboard, navigate to "My Orders", and locate the updated order. Verify that the status displays as "Dispatched" and that the "Track Package" button redirects to the tracking URL.

EXPECTED BEHAVIOR
Database: Automatically transitions status columns, writes transitions to order_status_history logs, and sets confirmed_at and placed_at timestamps.

CRITICAL EDGE CASES / HIDDEN ISSUES
🚨 ZERO AUTOMATED NOTIFICATIONS: Transitioning an order does not trigger any email or webhook notification to the customer! The backend service admin_update_order_status inside orders_service.py only updates the database:

Python
await self.transition_order_state(
    order,
    to_status=to_status,
    reason=reason or "Admin status update",
    changed_by=admin_user_id,
    metadata={"source": "admin_api"},
)
This is a critical gap. The system completely lacks transactional emails for status updates (e.g. "Your order has been shipped").

State Transition Violations: The backend enforces a strict transition matrix (ORDER_TRANSITIONS). Attempting to jump from PENDING to DISPATCHED bypasses CONFIRMED and will raise a ValidationError (422), blocking the request. The admin panel must transition status sequentially.

5. Customer Order Confirmation Email
THE QA PROTOCOL
Add items to your cart and navigate to checkout.

Complete checkout via Stripe (or trigger the successful payment webhook callback).

Observe backend logs for transactional email triggers.

Verify the email inbox of the buyer for an HTML receipt.

Audit the email template formatting inside a web preview tool to verify responsiveness, layout structure, and itemized calculations.

EXPECTED BEHAVIOR
Database: The checkout session transitions to COMPLETED, the cart status changes to CONVERTED, and a new Order row is created.

Worker: Fails over gracefully or pushes a background job to Celery to fetch order details and dispatch the Graph email.

CRITICAL EDGE CASES / HIDDEN ISSUES
🚨 TODO CODE STUB: The Celery task responsible for sending order confirmation receipts (app/tasks/email_tasks.py at line 62) is entirely a TODO stub!

Python
@celery_app.task(bind=True, name="email.send_order_confirmation", max_retries=3, default_retry_delay=60)
def send_order_confirmation_email_task(self, user_id: str, order_id: str):
    try:
        # TODO: load user email + order summary here, then call:
        #   from app.modules.email.email_service import send_order_confirmation_email
        #   send_order_confirmation_email(to=email, order=order_summary)
        logger.info("Order confirmation email queued | user_id={} order_id={}", user_id, order_id)
        return {"status": "queued", "user_id": user_id, "order_id": order_id}
No confirmation email is ever sent to buyers. This is a critical gap that will lead to severe customer support overhead.

Spam Folder Triggers: If the email body is ever wired up, the Microsoft Graph mailer uses the email configuration MS_GRAPH_SENDER_EMAIL. If this sender domain lacks proper SPF, DKIM, and DMARC DNS settings on the Entra ID tenant, all transactional emails will be flagged as spam by receiver clients (Gmail, Outlook).

6. Reset Password Pane & Security Posture
THE QA PROTOCOL
Open the Customer Login pane and click "Forgot Password".

Input an email that does not exist in the database and click submit. Verify that the UI displays a generic success screen ("If an account exists, we sent a code") rather than declaring the email invalid.

Input a valid customer email and submit. Locate the 6-digit OTP code in the email (or server console logs).

Open the password reset screen on the UI.

Attempt to input an incorrect OTP code 5 times. Verify that a lockout is triggered, locking out the OTP.

Retrieve a new OTP, enter it correctly, and type a new password. Verify successful password update.

Attempt to log in immediately using the old password and verify it is rejected. Log in with the new password and verify success.

Verify that any active browser sessions on other devices are terminated, forcing a re-login.

EXPECTED BEHAVIOR
Security: Emails are normalized (lowercased/trimmed) to prevent bypass.

Database: Updates password_hash using standard hashing (argon2/bcrypt via passlib), clears the current_refresh_jti column on the user, and revokes all active session refresh tokens inside auth_refresh_tokens to force global logout.

CRITICAL EDGE CASES / HIDDEN ISSUES
🚨 SENSITIVE DATA LOG LEAKAGE: The backend service auth_service.py logs plain text emails directly to server logs upon password reset:

Python
logger.info("Password reset completed | user_id={} email={}", user.id, email)
Logging raw user emails violates standard PII compliance (GDPR/PIPEDA). Logs should only record the anonymous user_id.

No Change-Password Endpoint: The platform lacks a standard logged-in password change form. A user who is logged in and wants to update their password must log out, hit the "Forgot Password" link, and request an email OTP.

OTP Lockout Bypass via Cooldown: If a brute-force script triggers a resend OTP request during an active attempt counter, the attempt count is wiped during deletion of the old unverified OTP record. However, the 60-second resend cooldown restricts rapid spam attempts.

7. CRM Lead Mapping & Duplicate Prevention
THE QA PROTOCOL
Open the public signup form and submit a new Dealer Application.

Enter duplicate organization names but unique emails, and verify sync behavior.

Check the CRM connector logs to verify structural lead mapping.

Simulate a network timeout on the CRM API during signup, and verify that the local user account creation succeeds while queuing the CRM sync for retry rather than crashing the signup flow.

EXPECTED BEHAVIOR
Database: Local database creates the dealer profile safely regardless of third-party API availability.

Sync: Lead mappings convert business_name to CRM company profiles, and contact_name and email to CRM contact entities. Duplicate check queries are triggered using matching phone/email formats to avoid duplicate lead records.

CRITICAL EDGE CASES / HIDDEN ISSUES
🚨 INTEGRATION GAPS: There is absolutely no CRM synchronization code implemented in the backend codebase! There are no imports of external CRM clients (Hubspot, Salesforce, etc.), no background synchronization workers, and no CRM mapping schemas. This feature is entirely non-existent.

API Failures block onboarding: If a basic synchronous integration is added in the future without Celery task wrapping, any network latency or API downtime from the CRM will block signups, causing registration endpoints to timeout and return 500 errors to customers.

8. Zoho Sales Webhook Automation
THE QA PROTOCOL
Add items to your cart, fill out shipping details, and complete checkout.

Observe network webhooks firing in the developer console or background worker logs.

Access the Zoho CRM Sandbox dashboard.

Verify that a new Sale/Order record appears in the Zoho panel within 5 seconds of order completion, detailing itemized volumes, unit prices, customer business metadata, and calculated taxes.

In the backend console, simulate a webhook transmission failure (e.g. returning a 502/503 from Zoho).

Verify that the backend records the failure in an integration log, triggers a queue retry, and does not roll back the customer's successful transaction in the database.

EXPECTED BEHAVIOR
Integration: A real-time webhook payload is constructed upon successful order finalization, dispatching transaction objects directly to Zoho's REST API.

CRITICAL EDGE CASES / HIDDEN ISSUES
🚨 INTEGRATION GAPS: No Zoho API integration or order webhook triggers exist in the repository! There are no Zoho configurations inside .env or .env.example, no HTTP clients hitting Zoho endpoints, and no Zoho synchronization tasks.

Calculated Totals Math Discrepancy: Zoho expects strictly rounded tax and item totals. If the local system passes high-precision floats/decimals without rounding to Zoho, Zoho's API will reject the payload due to a subtotal calculation mismatch (e.g., local total is $100.004, but Zoho calculates it as $100.00). Decimals must be strictly quantized to .quantize(Decimal("0.01")) before webhook dispatch.

9. Coupon Discount Bug & Subtotals
THE QA PROTOCOL
Create a coupon via the database or admin dashboard:

Type: percentage, Value: 10%, Min Order: $100.00, Max Discount: $50.00.

As a customer, add items to your cart totaling $50.00 and apply the coupon code. Verify that the API returns a validation error stating the cart subtotal does not meet the minimum order requirements.

Add more items to reach $150.00 and apply the coupon. Verify that the cart displays a subtotal of $150.00, a discount of $15.00 (10%), and a new subtotal of $135.00.

Add items to reach a subtotal of $600.00 and apply the coupon. Verify that the discount amount is capped at exactly $50.00 (enforcing the max_discount_amount limit) rather than calculating $60.00.

Apply a fixed coupon of $20.00 on a cart containing $15.00 worth of products. Verify that the discount is capped at exactly $15.00 and does not result in a negative total amount.

EXPECTED BEHAVIOR
Database: Reserves coupon usage inside coupon_usages table with status = 'reserved'. Once the order is placed, updates usage to status = 'applied' and links it directly to order_id.

Calculations: Subtotal, discount, tax, and delivery fee are calculated sequentially. Tax must only be calculated on the taxable amount after discount: taxable_amount = max(subtotal - discount_amount, 0).

CRITICAL EDGE CASES / HIDDEN ISSUES
🚨 THE STALE COUPON EXPIRE BUG: When a checkout session is created, the coupon is validated and saved under checkout_sessions.coupon_id. The checkout session remains valid for 30 minutes (expires_at = now + 30m). However, during final order creation from the checkout session (create_order_from_checkout), the system never re-validates the coupon limits, activation, or expiration date! If a coupon is set to expire at 12:00 PM, and a user creates a checkout session at 11:59 AM, they can place their order at 12:15 PM and still receive the discount on the expired coupon.

Cart Price Desync: Cart items and subtotals are validated on-the-fly and never persisted in the carts table. If an admin updates a product variant price after a customer has loaded their cart but before they checkout, the checkout subtotal recalculation will cause a client-side error unless the client fetches cart prices immediately prior to checkout creation.

10. Dashboard "More" Section Rep Details
THE QA PROTOCOL
Locate a customer user in the database and verify that they have an assigned sales representative: users.sales_rep_id = <rep_id>.

Authenticate as this customer on the storefront.

Open the browser developer console, navigate to the Network tab, and locate the profile profile endpoint response: GET /api/v1/auth/me (or GET /api/v1/auth/me/details).

Audit the JSON payload. Verify if sales_rep, sales_rep_name, or sales_rep_id is present in the response payload.

Navigate to the Customer Dashboard "More" section on the storefront and verify if the Sales Rep name, phone number, and position are displayed.

EXPECTED BEHAVIOR
Database: The users table correctly holds the foreign key sales_rep_id referencing the sales_reps table. The ORM includes a relationship("SalesRep", back_populates="users") join.

UI: Storefront dashboard displays the dedicated sales representative's contact info under the profile details.

CRITICAL EDGE CASES / HIDDEN ISSUES
🚨 THE RESPONSE DTO OMISSION BUG: While the database and ORM entity are perfectly mapped, the API response DTOs completely omit the sales rep field!

UserResponseDTO in app/modules/auth/auth_dto.py (lines 305-322) has no field for sales rep.

UserDetailsDTO in app/modules/users/users_dto.py (lines 104-122) has no field for sales rep.
As a result, the backend never serializes or returns this data in the profile responses, making it impossible for the frontend storefront to display it, causing the "More" section to remain blank.

Lazy Loading Exceptions: If the DTOs are updated to include a sales_rep object, executing the endpoint will raise a SQLAlchemy DetachedInstanceError or fail to fetch the details unless the query explicitly requests selectinload(User.sales_rep) during user fetching in users_service.py or auth_service.py.

11. Empty Admin Reports Panel
THE QA PROTOCOL
Log in to the Admin Panel and open the "Reports" dashboard.

Verify that total orders, revenues, and new user summaries are rendered.

Select a date-range filter using the calendar date picker (e.g., from 2026-05-01 to 2026-05-28).

Click apply. Observe the network tab for GET /api/v1/admin-reports/summary?date_from=2026-05-01&date_to=2026-05-28.

Verify if the API returns a 422 Validation Error or a 500 Database Query Error.

EXPECTED BEHAVIOR
Database: Summarizes revenue using func.coalesce(func.sum(Order.total_amount), 0) and filters registrations and orders using date queries.

UI: Renders metric cards for Sales, Orders Count, and Average Order Value, updated in real-time according to the selected date range.

CRITICAL EDGE CASES / HIDDEN ISSUES
🚨 THE ISO DATETIME PARSING FAILURE: In admin_reports_route.py (lines 27-28), the query inputs are typed strictly as datetime | None:
date_from: datetime | None = Query(default=None, alias="date_from")
If a standard frontend datepicker submits dates in calendar format (YYYY-MM-DD like 2026-05-01), FastAPI's Pydantic parser will fail to parse the string as a full timezone-aware datetime and raise a 422 Validation Error, causing the dashboard query to crash and the dashboard panel to remain empty!

Database Timezone Mismatch: The backend filters orders using Order.created_at >= date_from. In PostgreSQL, created_at is a timezone-aware column (DateTime(timezone=True)). If the query parses date_from as a naive UTC-0 datetime, but the server is running in local time (e.g. EST/EDT), transactions placed late in the day will be excluded or shifted across date limits, skewing reports.

12. Admin Referral Field Mapping
THE QA PROTOCOL
Open the Database management console and locate the users table schema.

Verify the exact column names, types, and constraints storing registration referral sources.

Create a test dealer account and input a specific Sales Rep ID and a discovery source (e.g., "Google Search").

Open the Admin Panel, navigate to "Dealers / Customers", and click on the test dealer.

Verify that both the attributed Sales Rep and the onboarding discovery text are rendered in the Customer Detail view.

EXPECTED BEHAVIOR
Database: Referral data is stored directly in the users table across two columns:

sales_rep_id (UUID, ForeignKey referencing sales_reps.id)

how_found (Text, nullable, representing the discovery source)

UI: Displays these details under a "Referral & Sales Attribution" card inside the Admin panel.

CRITICAL EDGE CASES / HIDDEN ISSUES
🚨 API EXPOSURE GAP: Although the database correctly stores both columns, the admin user list and details APIs fail to expose either field to the client!

UserListItemDTO (used to populate the main Admin customer directory table) completely omits sales_rep_id, sales_rep_name, and how_found.

UserDetailsDTO (used to populate the detail pane) also omits both fields.
Because the API does not expose the data, the Admin UI cannot render it, leaving administrators in the dark about customer referral channels.

Deleted Sales Rep Cascades: If a Sales Rep is soft-deleted or deactivated, the user's sales_rep_id is set to NULL due to the foreign key constraint ondelete="SET NULL". While this prevents relational database crashes, historical orders attributed to that representative will lose association in standard queries unless the rep name is captured on the Order itself at order creation time (which the Order entity correctly does by saving sales_rep_id on the order record).

Technical Recommendations for Resolution
1. Fixing the Commission Logic (Item 2)
Modify app/modules/sales_reps/sales_reps_service.py to aggregate litrage history per customer across orders, rather than relying on order indexes:

Python
# Proposed logic for cumulative threshold calculation
total_customer_liters = 0.0
commission_earned = 0.0

for order in customer_orders_oldest_first:
    order_liters = float(order.order_liters)
    if total_customer_liters >= 700.0:
        commission_earned += order_liters * 0.20
    elif total_customer_liters + order_liters > 700.0:
        high_rate_liters = 700.0 - total_customer_liters
        low_rate_liters = order_liters - high_rate_liters
        commission_earned += (high_rate_liters * 0.40) + (low_rate_liters * 0.20)
    else:
        commission_earned += order_liters * 0.40
    total_customer_liters += order_liters
2. Fixing Response DTO Omissions (Items 10 & 12)
Update app/modules/users/users_dto.py to append the missing fields to UserDetailsDTO:

Python
class UserDetailsDTO(BaseSchema):
    ...
    how_found: Optional[str] = None
    sales_rep_id: Optional[UUID] = None
    sales_rep_name: Optional[str] = None
Ensure you update the fetch query in users_service.py to include selectinload(User.sales_rep) and map the fields accordingly.

3. Fixing the Admin Reports Date Parser (Item 11)
Modify app/modules/admin_reports/admin_reports_route.py to accept simple date strings and convert them into timezone-aware datetimes safely on the backend:

Python
from datetime import date, time, timezone

@router.get("/summary")
async def get_summary(
    date_from: date | None = Query(default=None, alias="date_from"),
    date_to: date | None = Query(default=None, alias="date_to"),
    db: AsyncSession = Depends(get_db_session),
    _admin: dict = Depends(require_admin),
):
    # Convert naive date objects to timezone-aware datetimes
    datetime_from = datetime.combine(date_from, time.min).replace(tzinfo=timezone.utc) if date_from else None
    datetime_to = datetime.combine(date_to, time.max).replace(tzinfo=timezone.utc) if date_to else None
    
    summary = await service.get_summary(db, date_from=datetime_from, date_to=datetime_to)
    return respond(data=summary, message="Reports summary fetched")
This protects the backend from crashing when receiving calendar format date inputs (YYYY-MM-DD) and guarantees correct timezone calculations.