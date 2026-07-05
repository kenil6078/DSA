function isLeapYear(year) {
    // Write your logic here
     if ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) return "Leap Year";
        return "Not a Leap Year";
    
}

module.exports = { isLeapYear };