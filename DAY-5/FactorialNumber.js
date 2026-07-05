function factorial(n) {
    // Write your logic here
     let result = 1;
    for (let i = 2; i <= n; i++) {
        result *= i;
    }
    return result;
    
}

module.exports = { factorial };