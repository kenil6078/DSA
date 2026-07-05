function printDayName(day) {
  // check valid range for days
  if (day < 1 || day > 7) {
    return "Invalid day number";
  }

  switch (day) {
    case 1:
      return "Monday";
    case 2:
      return "Tuesday";
    case 3:
      return "Wednesday";
    case 4:
      return "Thursday";
    case 5:
      return "Friday";
    case 6:
      return "Saturday";
    case 7:
      return "Sunday";
  }
}

module.exports = { printDayName };
