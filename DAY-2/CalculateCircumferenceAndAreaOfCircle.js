function calculateCircleProperties(r) {
    // Write your logic here
    var C = (2 *Math.PI*r).toFixed(2)
    
    var A = (Math.PI*(r*r)).toFixed(2)
    
    return [C,A]
}

module.exports = { calculateCircleProperties };