function calculateFinalAmount(amount) {
    // Write your logic here
    let discount = 0;

    if (amount > 9000) discount = 0.20;
    else if (amount > 7000) discount = 0.10;
    else if (amount > 5000) discount = 0.05;

    return amount * (1 - discount);
}

module.exports = { calculateFinalAmount };