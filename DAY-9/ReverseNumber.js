function reverseNumber(n) {
  // Write your logic here
  let reversed = 0;
  while (n > 0) {
    let digit = n % 10; // Get the last digit
    reversed = reversed * 10 + digit; // Append digit to reversed number
    n = Math.floor(n / 10); // Remove the last digit
  }
  return reversed;
}

module.exports = { reverseNumber };
