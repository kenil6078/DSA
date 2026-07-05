function isStrongNumber(n) {
  // Write your logic here
  let temp = n;
  let sum = 0;

  // helper function for factorial
  function factorial(x) {
    let fact = 1;
    for (let i = 1; i <= x; i++) {
      fact *= i;
    }
    return fact;
  }

  while (temp > 0) {
    let digit = temp % 10;
    sum += factorial(digit);
    temp = Math.floor(temp / 10);
  }

  return sum === n ? "Yes" : "No";
}

module.exports = { isStrongNumber };
