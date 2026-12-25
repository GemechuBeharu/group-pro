
document.addEventListener("DOMContentLoaded", function () {

    const $ = id => document.getElementById(id);

    // =====================================
    // SAMPLE DATA
    // =====================================

    let S = api("state");
    if (!S) return;
    let users, rooms, resources, rules;
    function sync() { ({ users, rooms, resources, rules } = S); }
    sync();
    function send(name, data) {
        const result = api(name, data);
        if (!result) return false;
        S = result; sync(); renderAll();
        return result;
    }

    // =====================================
    // SAFE HTML TEXT
    // =====================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    // =====================================
    // NAVIGATION
    // =====================================

    const navLinks = document.querySelectorAll(".nav-link");
    const pages = document.querySelectorAll(".page");

    const titles = {
        dashboard: "Administrator Dashboard",
        users: "User Management",
        classrooms: "Classroom Management",
        resources: "Resource Management",
        rules: "Booking Rules",
        reports: "System Reports",
        settings: "Administrator Settings"
    };

    function showPage(pageName) {
        pages.forEach(page => page.classList.remove("active"));
        navLinks.forEach(link => link.classList.remove("active"));

        const page = $(pageName);
        if (!page) return;

        page.classList.add("active");

        const activeLink = document.querySelector(
            `.nav-link[data-page="${pageName}"]`
        );

        if (activeLink) activeLink.classList.add("active");

        $("pageTitle").textContent = titles[pageName];

        if (pageName === "reports") renderReports();
    }

    navLinks.forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            showPage(link.dataset.page);
        });
    });

    document.querySelectorAll('[data-page]:not(.nav-link)').forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            showPage(link.dataset.page);
        });
    });

    $("manageUsersButton").addEventListener("click", () => {
        showPage("users");
    });

    // =====================================
    // DASHBOARD STATISTICS
    // =====================================

    function renderDashboard() {
        $("totalUsers").textContent = users.length;

        $("totalStudents").textContent =
            users.filter(u => u.role === "Student").length;

        $("totalInstructors").textContent =
            users.filter(u => u.role === "Instructor").length;

        $("totalCoordinators").textContent =
            users.filter(u => u.role === "Coordinator").length;

        $("totalRooms").textContent = rooms.length;
        $("totalResources").textContent = resources.length;

        $("activeUsers").textContent =
            users.filter(u => u.status === "Active").length;

        // Demo count: this is not yet connected to booking records.
        $("totalBookings").textContent = S.bookings.length;

        const recent = users.slice(-5).reverse();

        $("recentUsers").innerHTML = recent.length
            ? recent.map(u => `
                <tr>
                    <td>${escapeHTML(u.id)}</td>
                    <td>${escapeHTML(u.name)}</td>
                    <td>${escapeHTML(u.email)}</td>
                    <td>${escapeHTML(u.role)}</td>
                    <td><span class="status ${escapeHTML(u.status)}">${escapeHTML(u.status)}</span></td>
                </tr>
            `).join("")
            : `<tr><td colspan="5">No users found.</td></tr>`;
    }

    // =====================================
    // USER MANAGEMENT
    // =====================================

    function renderUsers() {
        const search = $("userSearch").value.toLowerCase().trim();
        const role = $("roleFilter").value;
        const status = $("userStatusFilter").value;

        const filtered = users.filter(user => {
            const matchesSearch =
                user.name.toLowerCase().includes(search) ||
                user.email.toLowerCase().includes(search) ||
                user.id.toLowerCase().includes(search);

            const matchesRole = role === "All" || user.role === role;
            const matchesStatus = status === "All" || user.status === status;

            return matchesSearch && matchesRole && matchesStatus;
        });

        $("usersTable").innerHTML = filtered.length
            ? filtered.map(user => `
                <tr>
                    <td>${escapeHTML(user.id)}</td>
                    <td>${escapeHTML(user.name)}</td>
                    <td>${escapeHTML(user.email)}</td>
                    <td>${escapeHTML(user.role)}</td>
                    <td><span class="status ${escapeHTML(user.status)}">${escapeHTML(user.status)}</span></td>
                    <td>
                        <button class="action-button edit-button" data-edit-user="${escapeHTML(user.id)}">Edit</button>
                        <button class="action-button toggle-button" data-toggle-user="${escapeHTML(user.id)}">
                            ${user.status === "Active" ? "Deactivate" : "Activate"}
                        </button>
                    </td>
                </tr>
            `).join("")
            : `<tr><td colspan="6">No matching users found.</td></tr>`;
    }

    $("userSearch").addEventListener("input", renderUsers);
    $("roleFilter").addEventListener("change", renderUsers);
    $("userStatusFilter").addEventListener("change", renderUsers);

    function openUserModal(user = null) {
        $("userForm").reset();

        if (user) {
            $("userModalTitle").textContent = "Edit User";
            $("editUserId").value = user.id;
            $("userName").value = user.name;
            $("userEmail").value = user.email;
            $("userRole").value = user.role;
        } else {
            $("userModalTitle").textContent = "Add User";
            $("editUserId").value = "";
        }

        $("userModal").classList.add("show");
    }

    $("addUserButton").addEventListener("click", () => openUserModal());

    $("usersTable").addEventListener("click", function (event) {
        const editButton = event.target.closest("[data-edit-user]");
        const toggleButton = event.target.closest("[data-toggle-user]");

        if (editButton) {
            const user = users.find(u => u.id === editButton.dataset.editUser);
            if (user) openUserModal(user);
        }

        if (toggleButton) send("toggle_user", { id: toggleButton.dataset.toggleUser });
    });

    $("userForm").addEventListener("submit", function (event) {
        event.preventDefault();
        const result = send("save_user", { id: $("editUserId").value, name: $("userName").value,
            email: $("userEmail").value, role: $("userRole").value });
        if (!result) return;
        alert(result.password ? "User added. Temporary password (shown once): " + result.password : "User updated.");
        closeModal("userModal");
    });

    // =====================================
    // CLASSROOM MANAGEMENT
    // =====================================

    function renderRooms() {
        $("roomsTable").innerHTML = rooms.length
            ? rooms.map(room => `
                <tr>
                    <td>${escapeHTML(room.id)}</td>
                    <td>${escapeHTML(room.name)}</td>
                    <td>${escapeHTML(room.building)}</td>
                    <td>${Number(room.capacity)}</td>
                    <td>${escapeHTML(room.equipment)}</td>
                    <td><span class="status ${escapeHTML(room.status)}">${escapeHTML(room.status)}</span></td>
                    <td>
                        <button class="action-button toggle-button" data-toggle-room="${escapeHTML(room.id)}">
                            ${room.status === "Active" ? "Deactivate" : "Activate"}
                        </button>
                    </td>
                </tr>
            `).join("")
            : `<tr><td colspan="7">No classrooms found.</td></tr>`;
    }

    $("addRoomButton").addEventListener("click", () => {
        $("roomForm").reset();
        $("roomModal").classList.add("show");
    });

    $("roomForm").addEventListener("submit", function (event) {
        event.preventDefault();
        if (send("add_room", { id: $("roomId").value, name: $("roomName").value, building: $("roomBuilding").value, capacity: $("roomCapacity").value, equipment: $("roomEquipment").value || "None" })) closeModal("roomModal");
    });

    $("roomsTable").addEventListener("click", function (event) {
        const button = event.target.closest("[data-toggle-room]");
        if (button) send("toggle_room", { id: button.dataset.toggleRoom });
    });

    // =====================================
    // RESOURCE MANAGEMENT
    // =====================================

    function renderResources() {
        $("resourcesTable").innerHTML = resources.length
            ? resources.map(resource => `
                <tr>
                    <td>${escapeHTML(resource.id)}</td>
                    <td>${escapeHTML(resource.name)}</td>
                    <td>${escapeHTML(resource.category)}</td>
                    <td>${Number(resource.quantity)}</td>
                    <td>${escapeHTML(resource.location)}</td>
                    <td><span class="status ${escapeHTML(resource.status)}">${escapeHTML(resource.status)}</span></td>
                    <td>
                        <button class="action-button toggle-button" data-toggle-resource="${escapeHTML(resource.id)}">
                            ${resource.status === "Active" ? "Deactivate" : "Activate"}
                        </button>
                    </td>
                </tr>
            `).join("")
            : `<tr><td colspan="7">No resources found.</td></tr>`;
    }

    $("addResourceButton").addEventListener("click", () => {
        $("resourceForm").reset();
        $("resourceModal").classList.add("show");
    });

    $("resourceForm").addEventListener("submit", function (event) {
        event.preventDefault();
        if (send("add_resource", { name: $("resourceName").value, category: $("resourceCategory").value, quantity: $("resourceQuantity").value, location: $("resourceLocation").value })) closeModal("resourceModal");
    });

    $("resourcesTable").addEventListener("click", function (event) {
        const button = event.target.closest("[data-toggle-resource]");
        if (button) send("toggle_resource", { id: button.dataset.toggleResource });
    });

    // =====================================
    // BOOKING RULES
    // =====================================

    function displayRules() {
        $("maxDuration").value = rules.maxDuration;
        $("advanceDays").value = rules.advanceDays;
        $("openingTime").value = rules.openingTime;
        $("closingTime").value = rules.closingTime;
        $("approvalRequired").value = rules.approvalRequired;
        $("recurringAllowed").value = rules.recurringAllowed;
    }

    $("rulesForm").addEventListener("submit", function (event) {
        event.preventDefault();
        const data = {};
        ["maxDuration", "advanceDays", "openingTime", "closingTime", "approvalRequired", "recurringAllowed"]
            .forEach(id => data[id] = $(id).value);
        if (send("save_rules", data)) alert("Booking rules saved.");
    });

    // =====================================
    // REPORTS
    // =====================================

    function renderReports() {
        $("reportUsers").textContent = users.length;
        $("reportRooms").textContent = rooms.length;
        $("reportResources").textContent = resources.length;
        $("reportBookings").textContent = S.bookings.length;

        $("reportsTable").innerHTML = users.length
            ? users.map(user => `
                <tr>
                    <td>${escapeHTML(user.id)}</td>
                    <td>${escapeHTML(user.name)}</td>
                    <td>${escapeHTML(user.email)}</td>
                    <td>${escapeHTML(user.role)}</td>
                    <td>${escapeHTML(user.status)}</td>
                </tr>
            `).join("")
            : `<tr><td colspan="5">No report data.</td></tr>`;
    }

    $("exportUsersButton").addEventListener("click", function () {
        const headers = ["User ID", "Full Name", "Email", "Role", "Status"];

        const rows = users.map(user => [
            user.id, user.name, user.email, user.role, user.status
        ]);

        const csv = [headers, ...rows].map(row =>
            row.map(value =>
                `"${String(value ?? "").replace(/"/g, '""')}"`
            ).join(",")
        ).join("\n");

        const blob = new Blob(["\uFEFF" + csv], {
            type: "text/csv;charset=utf-8;"
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "SCBRMS_User_Report.csv";
        link.click();

        URL.revokeObjectURL(url);
    });

    // =====================================
    // ADMIN SETTINGS
    // =====================================

    $("adminName").value = S.me.name;
    $("adminEmail").value = S.me.email;

    $("settingsForm").addEventListener("submit", function (event) {
        event.preventDefault();
        if (send("profile", { name: $("adminName").value, email: $("adminEmail").value })) alert("Settings saved.");
    });

    // =====================================
    // MODAL CONTROLS
    // =====================================

    function closeModal(id) {
        $(id).classList.remove("show");
    }

    document.querySelectorAll("[data-close]").forEach(button => {
        button.addEventListener("click", () => {
            closeModal(button.dataset.close);
        });
    });

    document.querySelectorAll(".modal").forEach(modal => {
        modal.addEventListener("click", event => {
            if (event.target === modal) {
                modal.classList.remove("show");
            }
        });
    });

    // =====================================
    // RENDER ALL
    // =====================================

    function renderAll() {
        renderDashboard();
        renderUsers();
        renderRooms();
        renderResources();
        renderReports();
    }

    displayRules();
    renderAll();

});
