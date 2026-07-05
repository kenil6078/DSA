function sumEvenOddInRange(start, end) {
    let evenSum = 0;
    let oddSum = 0;

    // Loop through the range inclusive of start and end
    for (let i = start; i <= end; i++) {
        if (i % 2 === 0) {
            evenSum += i; // Add to even sum if divisible by 2
        } else {
            oddSum += i;  // Add to odd sum otherwise
        }
    }

    // Return the results as an object
    return { evenSum, oddSum };
}

module.exports = { sumEvenOddInRange };