function calculatePower(a, b) {
    // Write your logic here
    let res = 1
    for(let i=1;i<=b;i++)
    {
        res *= a
    }
    return res
    
}

module.exports = { calculatePower };