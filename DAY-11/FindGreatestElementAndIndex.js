function findGreatestElementAndIndex(arr) {
    let max = arr[0];
    let index = 0;

    for (let i = 1; i < arr.length; i++) {
        if (arr[i] > max) {
            max = arr[i];
            index = i;   // ✅ store index
        }
    }

    return [max, index];
}

module.exports = { findGreatestElementAndIndex };