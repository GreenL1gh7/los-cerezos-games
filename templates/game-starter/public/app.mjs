const btn = document.getElementById("demoBtn");
let count = 0;

btn.addEventListener("click", () => {
  count += 1;
  btn.textContent = `Нажатий: ${count}`;
});
