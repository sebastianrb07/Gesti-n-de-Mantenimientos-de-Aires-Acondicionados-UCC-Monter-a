const sideMenu = document.querySelector("aside");
const menuBtn = document.querySelector("#menu-btn");
const closeBtn = document.querySelector("#close-btn");

const themeToggler = document.querySelector(".theme-toggler");

// ---------- 1. Cargar modo guardado ----------
const savedTheme = localStorage.getItem("theme");

if (savedTheme === "dark") {
    document.body.classList.add('dark-theme-variables');

    // Actualizamos las bolitas del switch
    themeToggler.querySelector('span:nth-child(1)').classList.add('active');
    themeToggler.querySelector('span:nth-child(2)').classList.remove('active');
}

// ---------- 2. Cambiar tema al hacer clic ----------
themeToggler.addEventListener('click', () => {
    document.body.classList.toggle('dark-theme-variables');

    const isDark = document.body.classList.contains('dark-theme-variables');

    // Cambiar las bolitas del switch
    themeToggler.querySelector('span:nth-child(1)').classList.toggle('active');
    themeToggler.querySelector('span:nth-child(2)').classList.toggle('active');

    // Guardar preferencia
    localStorage.setItem("theme", isDark ? "dark" : "light");
});

// ---------- Sidebar ----------
menuBtn.addEventListener('click', () => {
    sideMenu.style.display = 'block';
});

closeBtn.addEventListener('click', () => {
    sideMenu.style.display = 'none';
});
