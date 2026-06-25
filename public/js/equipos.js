document.addEventListener("DOMContentLoaded", () => {
  const filtro = document.getElementById("selectPiso");
  const secciones = document.querySelectorAll(".piso");

  if (filtro) {
    filtro.addEventListener("change", () => {
      const valor = filtro.value;

      secciones.forEach(sec => {
        if (valor === "todos" || sec.dataset.piso === valor) {
          sec.style.display = "block";
          sec.style.opacity = 0;
          sec.style.transform = "translateY(15px)";
          setTimeout(() => {
            sec.style.transition = "opacity 0.4s ease, transform 0.4s ease";
            sec.style.opacity = 1;
            sec.style.transform = "translateY(0)";
          }, 50);
        } else {
          sec.style.transition = "opacity 0.3s ease, transform 0.3s ease";
          sec.style.opacity = 0;
          sec.style.transform = "translateY(-10px)";
          setTimeout(() => {
            sec.style.display = "none";
          }, 300);
        }
      });
    });
  }
});
