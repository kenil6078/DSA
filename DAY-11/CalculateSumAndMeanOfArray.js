function calculateSumAndMean(arr, n) {
    let sum = 0;   // ✅ fix

    for (let i = 0; i < n; i++) {
        sum += arr[i];
    }

    let mean = sum / n;

    return [sum,mean.toFixed(1)]
}

module.exports = { calculateSumAndMean };