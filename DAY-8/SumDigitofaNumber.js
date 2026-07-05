function sumOfDigits(n) {
  // Write your logic here
  let sum = 0;
  while (n > 0) {
    sum += n % 10; // Get the last digit
    n = Math.floor(n / 10); // Remove the last digit
  }
  return sum;
}

module.exports = { sumOfDigits };
