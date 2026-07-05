function printRightTriangleNumbers(n) {
    // Write your logic here
    for(let i=1; i<=n; i++)
    {
        for(let j=1; j<=i; j++)
        {
            process.stdout.write(j+" ");
        }
        console.log();
    }
}

module.exports = { printRightTriangleNumbers };