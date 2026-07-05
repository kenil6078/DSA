function printInvertedRightTriangle(n) {
    // Write your logic here
     for (let i = n; i >= 1; i--) {
        let row = "";

        for (let j = i; j >= 1; j--) {
            row += "* ";
        }

        console.log(row);
    }
}

module.exports = { printInvertedRightTriangle };