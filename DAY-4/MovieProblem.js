class Solution {
    get_movie_status(ratingStr) {
        let rating = parseFloat(ratingStr);

        if (rating >= 0 && rating <= 2.0) {
            return "Flop";
        } 
        else if (rating <= 3.4) {
            return "Semi-hit";
        } 
        else if (rating <= 4.5) {
            return "Hit";
        } 
        else {
            // This will now catch ratings > 4.5 as well as NaN values like "a"
            return "Super Hit";
        }
    }
}

module.exports = Solution;