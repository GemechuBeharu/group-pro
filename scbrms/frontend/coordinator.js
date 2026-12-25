
document.addEventListener("DOMContentLoaded", function () {

    const $ = id => document.getElementById(id);

    // =====================================
    // SAMPLE DATA
    // =====================================

    let S = api("state");
    if (!S) return;
    let bookings, classrooms, resources, maintenance;
    function sync() { ({ bookings, rooms: classrooms, resources, maintenance } = S); }
    sync();
    function send(name, data) {
        const result = api(name, data);
        if (!result) return false;
        S = result; sync(); renderAll();
        return true;
    }

    // =====================================
    // NAVIGATION
    // =====================================

    const navLinks = document.querySelectorAll(".nav-link");
    const pages = document.querySelectorAll(".page");

    const titles = {
        dashboard: "Coordinator Dashboard",
        requests: "Booking Requests",
        classrooms: "Classroom Management",
        resources: "Resource Management",
        maintenance: "Maintenance Management",
        reports: "Booking Reports",
        settings: "Coordinator Settings"
    };

    function showPage(pageName) {
        pages.forEach(page => page.classList.remove("active"));

        navLinks.forEach(link => link.classList.remove("active"));

        const targetPage = $(pageName);

        if (!targetPage) return;

        targetPage.classList.add("active");

        const activeLink = document.querySelector(
            `.nav-link[data-page="${pageName}"]`
        );

        if (activeLink) activeLink.classList.add("active");

        $("pageTitle").textContent = titles[pageName] || "Coordinator Dashboard";

        if (pageName === "reports") renderReports();
    }

    navLinks.forEach(link => {
        link.addEventListener("click", function (event) {
            event.preventDefault();
            showPage(this.dataset.page);
        });
    });

    document.querySelectorAll("[data-page]").forEach(link => {
        if (link.classList.contains("nav-link")) return;

        link.addEventListener("click", function (event) {
            event.preventDefault();
            showPage(this.dataset.page);
        });
    });

    $("viewRequestsButton").addEventListener("click", () => showPage("requests"));

    // =====================================
    // DASHBOARD STATISTICS
    // =====================================

    function renderDashboard() {
        $("totalRequests").textContent = bookings.length;

        $("pendingRequests").textContent =
            bookings.filter(b => b.status === "Pending").length;

        $("approvedRequests").textContent =
            bookings.filter(b => b.status === "Approved").length;

        $("totalClassrooms").textContent =
            classrooms.filter(r => r.status === "Active").length;

        const recent = bookings.slice().reverse().slice(0, 5);

        $("recentRequests").innerHTML = recent.length
            ? recent.map(b => `
                <tr>
                    <td>${escapeHTML(b.id)}</td>
                    <td>${escapeHTML(b.requester)}</td>
                    <td>${escapeHTML(b.room)}</td>
                    <td>${escapeHTML(b.date)}</td>
                    <td><span class="status ${escapeHTML(b.status)}">${escapeHTML(b.status)}</span></td>
                </tr>
            `).join("")
            : `<tr><td colspan="5">No booking requests found.</td></tr>`;
    }

    // =====================================
    // BOOKING REQUESTS
    // =====================================

    function renderRequests() {
        const filter = $("requestFilter").value;

        const filtered = bookings.filter(b =>
            filter === "All" || b.status === filter
        );

        $("requestsTable").innerHTML = filtered.length
            ? filtered.map(b => `
                <tr>
                    <td>${escapeHTML(b.id)}</td>
                    <td>${escapeHTML(b.requester)}</td>
                    <td>${escapeHTML(b.room)}</td>
                    <td>${escapeHTML(b.date)}</td>
                    <td>${escapeHTML(b.start)} - ${escapeHTML(b.end)}</td>
                    <td>${escapeHTML(b.purpose)}</td>
                    <td><span class="status ${escapeHTML(b.status)}">${escapeHTML(b.status)}</span></td>
                    <td>
                        ${
                            b.status === "Pending"
                            ? `<button class="action-button approve-button" data-decision="${escapeHTML(b.id)}">Review</button>`
                            : `<span>${escapeHTML(b.reason || "-")}</span>`
                        }
                    </td>
                </tr>
            `).join("")
            : `<tr><td colspan="8">No requests found.</td></tr>`;
    }

    $("requestFilter").addEventListener("change", renderRequests);

    $("requestsTable").addEventListener("click", function (event) {
        const button = event.target.closest("[data-decision]");
        if (!button) return;

        const booking = bookings.find(b => b.id === button.dataset.decision);
        if (!booking) return;

        $("decisionBookingId").value = booking.id;
        $("decisionStatus").value = "Approved";
        $("decisionReason").value = "";
        $("decisionModal").classList.add("show");
    });

    // =====================================
    // APPROVE / REJECT
    // =====================================

    $("decisionForm").addEventListener("submit", function (event) {
        event.preventDefault();
        if (send("decide", { id: $("decisionBookingId").value, status: $("decisionStatus").value,
            reason: $("decisionReason").value })) closeModal("decisionModal");
    });

    // =====================================
    // CLASSROOM MANAGEMENT
    // =====================================

    function renderClassrooms() {
        $("classroomsTable").innerHTML = classrooms.length
            ? classrooms.map(r => `
                <tr>
                    <td>${escapeHTML(r.id)}</td>
                    <td>${escapeHTML(r.name)}</td>
                    <td>${escapeHTML(r.building)}</td>
                    <td>${Number(r.capacity)}</td>
                    <td>${escapeHTML(r.equipment)}</td>
                    <td><span class="status ${escapeHTML(r.status)}">${escapeHTML(r.status)}</span></td>
                    <td>
                        <button class="action-button edit-button" data-toggle-room="${escapeHTML(r.id)}">
                            ${r.status === "Active" ? "Deactivate" : "Activate"}
                        </button>
                    </td>
                </tr>
            `).join("")
            : `<tr><td colspan="7">No classrooms available.</td></tr>`;
    }

    $("addClassroomButton").addEventListener("click", () => {
        $("classroomForm").reset();
        $("classroomModal").classList.add("show");
    });

    $("classroomForm").addEventListener("submit", function (event) {
        event.preventDefault();
        if (send("add_room", { id: $("roomId").value, name: $("roomName").value, building: $("roomBuilding").value, capacity: $("roomCapacity").value, equipment: $("roomEquipment").value || "None" })) closeModal("classroomModal");
    });

    $("classroomsTable").addEventListener("click", function (event) {
        const button = event.target.closest("[data-toggle-room]");
        if (button) send("toggle_room", { id: button.dataset.toggleRoom });
    });

    // =====================================
    // RESOURCE MANAGEMENT
    // =====================================

    function renderResources() {
        $("resourcesTable").innerHTML = resources.length
            ? resources.map(r => `
                <tr>
                    <td>${escapeHTML(r.id)}</td>
                    <td>${escapeHTML(r.name)}</td>
                    <td>${escapeHTML(r.category)}</td>
                    <td>${Number(r.quantity)}</td>
                    <td>${escapeHTML(r.location)}</td>
                    <td><span class="status ${escapeHTML(r.status)}">${escapeHTML(r.status)}</span></td>
                    <td>
                        <button class="action-button edit-button" data-toggle-resource="${escapeHTML(r.id)}">
                            ${r.status === "Active" ? "Deactivate" : "Activate"}
                        </button>
                    </td>
                </tr>
            `).join("")
            : `<tr><td colspan="7">No resources available.</td></tr>`;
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
    // MAINTENANCE MANAGEMENT
    // =====================================

    function renderMaintenance() {
        $("maintenanceTable").innerHTML = maintenance.length
            ? maintenance.map((m, index) => `
                <tr>
                    <td>${escapeHTML(m.resource)}</td>
                    <td>${escapeHTML(m.reason)}</td>
                    <td>${escapeHTML(m.start)}</td>
                    <td>${escapeHTML(m.end)}</td>
                    <td><span class="status ${escapeHTML(m.status)}">${escapeHTML(m.status)}</span></td>
                    <td>
                        ${
                            m.status === "Active"
                            ? `<button class="action-button edit-button" data-complete-maintenance="${index}">Complete</button>`
                            : "-"
                        }
                    </td>
                </tr>
            `).join("")
            : `<tr><td colspan="6">No maintenance records found.</td></tr>`;
    }

    $("addMaintenanceButton").addEventListener("click", () => {
        $("maintenanceForm").reset();
        $("maintenanceModal").classList.add("show");
    });

    $("maintenanceForm").addEventListener("submit", function (event) {
        event.preventDefault();
        if (send("add_maintenance", { resource: $("maintenanceResource").value.trim(), start: $("maintenanceStart").value, end: $("maintenanceEnd").value, reason: $("maintenanceReason").value })) closeModal("maintenanceModal");
    });

    $("maintenanceTable").addEventListener("click", function (event) {
        const button = event.target.closest("[data-complete-maintenance]");
        if (button) send("complete_maintenance", { key: maintenance[button.dataset.completeMaintenance].key });
    });

    // =====================================
    // REPORTS AND CSV EXPORT
    // =====================================

    function renderReports() {
        $("reportTotal").textContent = bookings.length;

        $("reportApproved").textContent =
            bookings.filter(b => b.status === "Approved").length;

        $("reportRejected").textContent =
            bookings.filter(b => b.status === "Rejected").length;

        $("reportsTable").innerHTML = bookings.length
            ? bookings.map(b => `
                <tr>
                    <td>${escapeHTML(b.id)}</td>
                    <td>${escapeHTML(b.requester)}</td>
                    <td>${escapeHTML(b.room)}</td>
                    <td>${escapeHTML(b.date)}</td>
                    <td><span class="status ${escapeHTML(b.status)}">${escapeHTML(b.status)}</span></td>
                </tr>
            `).join("")
            : `<tr><td colspan="5">No report data available.</td></tr>`;
    }

    $("exportReportButton").addEventListener("click", function () {
        const headers = [
            "Booking ID", "Requester", "Classroom",
            "Date", "Start Time", "End Time",
            "Purpose", "Status", "Decision Reason"
        ];

        const rows = bookings.map(b => [
            b.id, b.requester, b.room, b.date,
            b.start, b.end, b.purpose, b.status, b.reason
        ]);

        const csv = [headers, ...rows]
            .map(row => row.map(value =>
                `"${String(value ?? "").replace(/"/g, '""')}"`
            ).join(","))
            .join("\n");

        const blob = new Blob(["\uFEFF" + csv], {
            type: "text/csv;charset=utf-8;"
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "SCBRMS_Booking_Report.csv";
        link.click();

        URL.revokeObjectURL(url);
    });

    // =====================================
    // SETTINGS
    // =====================================

    const fields = document.querySelectorAll("#settings input");
    fields[0].value = S.me.name;
    fields[1].value = S.me.email;
    $("saveSettingsButton").addEventListener("click", function () {
        if (send("profile", { name: fields[0].value, email: fields[1].value })) alert("Profile saved.");
    });

    // =====================================
    // MODAL CONTROLS
    // =====================================

    function closeModal(id) {
        $(id).classList.remove("show");
    }

    $("closeDecisionModal").addEventListener("click", () => closeModal("decisionModal"));
    $("closeClassroomModal").addEventListener("click", () => closeModal("classroomModal"));
    $("closeResourceModal").addEventListener("click", () => closeModal("resourceModal"));
    $("closeMaintenanceModal").addEventListener("click", () => closeModal("maintenanceModal"));

    document.querySelectorAll(".modal").forEach(modal => {
        modal.addEventListener("click", function (event) {
            if (event.target === modal) {
                modal.classList.remove("show");
            }
        });
    });

    // =====================================
    // BASIC HTML ESCAPING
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
    // RENDER EVERYTHING
    // =====================================

    function renderAll() {
        renderDashboard();
        renderRequests();
        renderClassrooms();
        renderResources();
        renderMaintenance();
        renderReports();
    }

    renderAll();

});
