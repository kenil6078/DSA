function calculateElectricityBill(unit) {
    // Write your logic here
      let bill = 0;

    if (unit > 400) {
        bill += (unit - 400) * 13;
        unit = 400;
    }
    if (unit > 200) {
        bill += (unit - 200) * 8;
        unit = 200;
    }
    if (unit > 100) {
        bill += (unit - 100) * 6;
        unit = 100;
    }
    if (unit > 0) {
        bill += unit * 4.2;
    }

    return bill.toFixed(1);
}

module.exports = { calculateElectricityBill };