document.addEventListener("DOMContentLoaded", () => {
  const circle = document.querySelector(".disponibilidad svg circle");
  const percentText = document.querySelector(".disponibilidad h1");

  if (!circle || !percentText) return;

  // Leer el porcentaje desde el texto (ejemplo: "75%")
  const percent = parseInt(percentText.textContent.replace("%", "")) || 0;
  const radius = 36;
  const circumference = 2 * Math.PI * radius;

  // Configurar el círculo
  circle.style.strokeDasharray = circumference;
  circle.style.strokeDashoffset = circumference;

  // Forzar un pequeño retraso para que el navegador aplique la animación
  setTimeout(() => {
    const offset = circumference - (percent / 100) * circumference;
    circle.style.transition = "stroke-dashoffset 1.5s ease-out";
    circle.style.strokeDashoffset = offset;
  }, 200);
});
