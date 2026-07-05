function isPrime(n) {
    // Write your logic here
    if (n <= 1) return "Not Prime";

    for (let i = 2; i <= Math.sqrt(n); i++) {
        if (n % i === 0) {
            return "Not Prime";
        }
    }

    return "Prime";
    
}

module.exports = { isPrime };