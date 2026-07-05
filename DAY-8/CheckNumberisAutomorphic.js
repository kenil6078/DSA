function isAutomorphic(n) {
    // Write your logic here
     let square = n * n;
    let temp = n;

    while (temp > 0) {
        if (temp % 10 !== square % 10) {
            return "No";
        }
        temp = Math.floor(temp / 10);
        square = Math.floor(square / 10);
    }

    return "Yes";
}

module.exports = { isAutomorphic };