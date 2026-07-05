import promptSync from "prompt-sync";

const prompt = promptSync();

const a = Number(prompt("Enter A : "));
const b = Number(prompt("Enter B : "));

function SwapNumber(a, b) {
  a = a + b;
  b = a - b;
  a = a - b;

  console.log("After Swap:");
  console.log("A =", a);
  console.log("B =", b);
}

SwapNumber(a, b);