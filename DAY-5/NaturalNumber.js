/**
 * Recursively prints natural numbers from 1 to n, separated by a space.
 * @param {number} n
 */
function printNumbers(n) {
   //Write your code here
  let result = "";

  for (let i = 1; i <= n; i++) {
    result += i + " ";
  }

  console.log(result.trim());
   
}

module.exports = { printNumbers };