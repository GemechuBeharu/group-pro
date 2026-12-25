
/* =========================================
   SCBRMS - REGISTRATION JAVASCRIPT
========================================= */

document.addEventListener("DOMContentLoaded", function () {

    const registrationForm = document.getElementById("registrationForm");
    const message = document.getElementById("formMessage");

    const fullName = document.getElementById("fullName");
    const userId = document.getElementById("userId");
    const email = document.getElementById("email");
    const department = document.getElementById("department");
    const role = document.getElementById("role");
    const password = document.getElementById("password");
    const confirmPassword = document.getElementById("confirmPassword");
    const terms = document.getElementById("terms");

    function showMessage(text, type) {
        message.textContent = text;
        message.className = "form-message " + type;
    }

    registrationForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const nameValue = fullName.value.trim();
        const idValue = userId.value.trim();
        const emailValue = email.value.trim().toLowerCase();
        const departmentValue = department.value.trim();
        const roleValue = role.value;
        const passwordValue = password.value;
        const confirmValue = confirmPassword.value;

        // Check required information
        if (
            !nameValue ||
            !idValue ||
            !emailValue ||
            !departmentValue ||
            !roleValue
        ) {
            showMessage("Please complete all required fields.", "error");
            return;
        }

        // Check email format
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(emailValue)) {
            showMessage("Please enter a valid email address.", "error");
            return;
        }

        // Check password length and composition
        const passwordPattern = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

        if (!passwordPattern.test(passwordValue)) {
            showMessage(
                "Password must contain at least 8 characters, a letter, and a number.",
                "error"
            );
            return;
        }

        // Confirm passwords
        if (passwordValue !== confirmValue) {
            showMessage("Passwords do not match.", "error");
            return;
        }

        // Check terms
        if (!terms.checked) {
            showMessage("Please accept the terms and conditions.", "error");
            return;
        }

        const r = request("register", { name: nameValue, userId: idValue, email: emailValue,
            department: departmentValue, password: passwordValue,
            role: roleValue === "Facility Coordinator" ? "Coordinator" : roleValue });
        if (r.status !== 200) { showMessage(r.body.error, "error"); return; }

        showMessage(
            "Registration submitted successfully! Your account is awaiting approval. Login will be available after account activation.",
            "success"
        );

        registrationForm.reset();
    });

});
