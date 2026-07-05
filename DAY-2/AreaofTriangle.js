function AreaOfTriangle(a, b, c) {
  // Write your logic here
  let s = (a + b + c) / 2;

  // Calculate the area using Heron's formula
  let area = Math.sqrt(s * (s - a) * (s - b) * (s - c));

  // Return the area
  return area.toFixed(2);
}
