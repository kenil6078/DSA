function printFactors(n) {
    let res = [];

    // Efficiently find all factors up to the square root of n
    for (let i = 1; i <= Math.sqrt(n); i++) {
        if (n % i === 0) {
            res.push(i);
            // Avoid duplicating the square root factor (e.g., 6 * 6 = 36)
            if (i !== n / i) {
                res.push(n / i);
            }
        }
    }

    // Sort the factors in ascending order
    res.sort((a, b) => a - b);

    // Print the space-separated factors to the console
    console.log(res.join(" "));
}

module.exports = { printFactors };