/**
 * Recursively prints natural numbers from n to 1, separated by a space.
 * @param {number} n
 */
function printNumbers(n) {
   //Write your code here
    let result = "";

     for (let i = n; i >= 1; i--) {
            result += i + " ";
            }

        console.log(result.trim());
   
}

module.exports = { printNumbers };