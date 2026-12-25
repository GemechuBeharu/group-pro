// Talks to the Django backend. Requests are synchronous to keep the page scripts simple.
function request(name, data) {
    const x = new XMLHttpRequest();
    x.open(data ? "POST" : "GET", "/api/" + name, false);
    const token = (document.cookie.match(/csrftoken=([^;]+)/) || [])[1];
    if (data) x.setRequestHeader("X-CSRFToken", token || "");
    try { x.send(data ? JSON.stringify(data) : null); }
    catch (e) { return { status: 0, body: { error: "Cannot reach the server." } }; }
    let body;
    try { body = JSON.parse(x.responseText); } catch (e) { body = { error: "Server error." }; }
    return { status: x.status, body };
}
function api(name, data) {
    const r = request(name, data);
    if (r.status === 200) return r.body;
    alert(r.body.error);
    if (r.status === 401) location.href = "login.html";
    return null;
}
document.addEventListener("click", function (e) {
    if (!e.target.closest('a[href="login.html"], .logout-link')) return;
    if (!document.querySelector(".sidebar, .student-sidebar")) return;
    e.preventDefault();
    api("logout", {});
    location.href = "login.html";
});
document.addEventListener("DOMContentLoaded", function () {
    const bar = document.querySelector(".sidebar");
    if (bar && !bar.querySelector('a[href="login.html"]'))
        bar.insertAdjacentHTML("beforeend", '<a href="login.html" class="nav-link">↪ Logout</a>');
});
// Phone menu button for the dashboards that do not have one (admin, coordinator).
document.addEventListener("DOMContentLoaded", function () {
    const bar = document.querySelector(".sidebar");
    const top = document.querySelector(".topbar");
    if (!bar || !top || document.getElementById("menuButton")) return;
    const button = document.createElement("button");
    button.textContent = "☰";
    button.setAttribute("aria-label", "Open menu");
    button.style.cssText = "border:none;background:none;font-size:22px";
    const narrow = window.matchMedia("(max-width: 768px)");
    const update = () => { button.style.display = narrow.matches ? "block" : "none"; };
    narrow.addEventListener("change", update);
    update();
    button.addEventListener("click", () => bar.classList.toggle("open"));
    bar.addEventListener("click", e => { if (e.target.closest("a")) bar.classList.remove("open"); });
    top.prepend(button);
});
