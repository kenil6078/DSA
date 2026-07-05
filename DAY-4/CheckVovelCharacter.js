function checkChar(ch) {
    // check if not an alphabet
    if (!(ch >= 'a' && ch <= 'z') && !(ch >= 'A' && ch <= 'Z')) {
        return "Invalid input";
    }
    else if (
        ch === 'a' || ch === 'e' || ch === 'i' || ch === 'o' || ch === 'u' ||
        ch === 'A' || ch === 'E' || ch === 'I' || ch === 'O' || ch === 'U'
    ) {
        return "Vowel";
    }
    else {
        return "Consonant";
    }
}

module.exports = { checkChar };
