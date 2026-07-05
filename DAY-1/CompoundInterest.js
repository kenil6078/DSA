function calculateCompoundInterest(P, r, t, n) {
  // Write your logic here
  const A = P * Math.pow(1 + r / n, n * t);
  const CI = A - P;
  return CI;
}

const ans = calculateCompoundInterest(1000,0.04,6,7)

console.log(ans)