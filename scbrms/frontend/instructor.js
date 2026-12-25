
document.addEventListener("DOMContentLoaded", function () {

    // =====================================
    // 1. ELEMENTS
    // =====================================

    const $ = id => document.getElementById(id);

    const sidebar = $("sidebar");
    const menuButton = $("menuButton");
    const navLinks = document.querySelectorAll(".nav-link");
    const pages = document.querySelectorAll(".page");
    const pageTitle = $("pageTitle");

    const bookingModal = $("bookingModal");
    const bookingForm = $("bookingForm");
    const closeModal = $("closeModal");

    const roomResults = $("roomResults");
    const searchForm = $("searchForm");

    // =====================================
    // 2. SAMPLE ROOM DATA
    // =====================================

    let S = api("state");
    if (!S) return;
    const rooms = S.rooms;

    // =====================================
    // 3. DATE FUNCTIONS
    // =====================================

    function formatDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function getDateAfter(days) {
        const date = new Date();
        date.setDate(date.getDate() + days);
        return formatDate(date);
    }

    // =====================================
    // 4. BOOKING STORAGE
    // =====================================

    let bookings = S.bookings;

    function send(name, data) {
        const result = api(name, data);
        if (!result) return false;
        S = result; bookings = S.bookings;
        return true;
    }

    // =====================================
    // 5. SAFE HTML
    // =====================================

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, character => {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            };

            return entities[character];
        });
    }

    // =====================================
    // 6. PAGE NAVIGATION
    // =====================================

    const titles = {
        dashboard: "Instructor Dashboard",
        search: "Find Classrooms",
        bookings: "My Bookings",
        resources: "Campus Resources",
        settings: "Account Settings"
    };

    function showPage(pageId) {
        const selectedPage = $(pageId);

        if (!selectedPage) return;

        pages.forEach(page => page.classList.remove("active"));
        navLinks.forEach(link => link.classList.remove("active"));

        selectedPage.classList.add("active");

        const activeLink = document.querySelector(
            `.nav-link[data-page="${pageId}"]`
        );

        if (activeLink) {
            activeLink.classList.add("active");
        }

        pageTitle.textContent = titles[pageId] || "Instructor Dashboard";

        sidebar.classList.remove("open");

        if (pageId === "dashboard") updateDashboard();
        if (pageId === "bookings") renderBookings();
        if (pageId === "search") renderRooms(rooms);
    }

    navLinks.forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            showPage(link.dataset.page);
        });
    });

    document.querySelectorAll("[data-goto]").forEach(button => {
        button.addEventListener("click", () => {
            showPage(button.dataset.goto);
        });
    });

    menuButton.addEventListener("click", () => {
        sidebar.classList.toggle("open");
    });

    // =====================================
    // 7. DASHBOARD STATISTICS
    // =====================================

    function updateDashboard() {
        $("totalBookings").textContent = bookings.length;

        $("approvedBookings").textContent =
            bookings.filter(item => item.status === "Approved").length;

        $("pendingBookings").textContent =
            bookings.filter(item => item.status === "Pending").length;

        $("rejectedBookings").textContent =
            bookings.filter(item => item.status === "Rejected").length;

        renderRecentBookings();
    }

    // =====================================
    // 8. RECENT BOOKINGS
    // =====================================

    function renderRecentBookings() {
        const table = $("recentBookings");

        const recent = [...bookings]
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(0, 5);

        if (!recent.length) {
            table.innerHTML = `
                <tr><td colspan="5">No bookings available.</td></tr>
            `;
            return;
        }

        table.innerHTML = recent.map(booking => `
            <tr>
                <td>${escapeHTML(booking.id)}</td>
                <td>${escapeHTML(booking.roomName)}</td>
                <td>${escapeHTML(booking.date)}</td>
                <td>${escapeHTML(booking.start)} - ${escapeHTML(booking.end)}</td>
                <td>
                    <span class="status ${escapeHTML(booking.status)}">
                        ${escapeHTML(booking.status)}
                    </span>
                </td>
            </tr>
        `).join("");
    }

    // =====================================
    // 9. ROOM SEARCH
    // =====================================

    function renderRooms(roomList) {
        $("roomCount").textContent = `${roomList.length} resources`;

        if (!roomList.length) {
            roomResults.innerHTML = `
                <div class="panel">
                    <p>No classrooms match your search.</p>
                </div>
            `;
            return;
        }

        roomResults.innerHTML = roomList.map(room => {
            let icon = "▤";

            if (room.type === "Laboratory") icon = "⌘";
            if (room.type === "Lecture Hall") icon = "▦";

            return `
                <div class="room-card">
                    <div class="room-icon">${icon}</div>
                    <h3>${escapeHTML(room.name)}</h3>
                    <p><strong>Room ID:</strong> ${escapeHTML(room.id)}</p>
                    <p><strong>Type:</strong> ${escapeHTML(room.type)}</p>
                    <p><strong>Building:</strong> ${escapeHTML(room.building)}</p>
                    <p><strong>Capacity:</strong> ${room.capacity} people</p>
                    <p><strong>Equipment:</strong> ${escapeHTML(room.equipment)}</p>

                    <button class="primary-button book-room-button"
                        data-room-id="${escapeHTML(room.id)}">
                        Book This Room
                    </button>
                </div>
            `;
        }).join("");
    }

    searchForm.addEventListener("submit", event => {
        event.preventDefault();

        const type = $("roomType").value;
        const building = $("building").value;
        const capacity = Number($("capacity").value) || 0;

        const filteredRooms = rooms.filter(room => {
            return (!type || room.type === type) &&
                (!building || room.building === building) &&
                room.capacity >= capacity;
        });

        renderRooms(filteredRooms);
    });

    // =====================================
    // 10. BOOKING MODAL
    // =====================================

    function openBookingModal(roomId = "") {
        const room = rooms.find(item => item.id === roomId);

        if (!room) {
            alert("Please select a classroom from the search results first.");
            return;
        }

        bookingForm.reset();

        $("selectedRoomId").value = room.id;
        $("selectedRoomName").value = `${room.name} (${room.id})`;

        $("bookingDate").min = getDateAfter(0);
        $("bookingDate").value = getDateAfter(1);

        bookingModal.classList.add("show");
    }

    function closeBookingModal() {
        bookingModal.classList.remove("show");
    }

    closeModal.addEventListener("click", closeBookingModal);

    bookingModal.addEventListener("click", event => {
        if (event.target === bookingModal) {
            closeBookingModal();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeBookingModal();
        }
    });

    $("welcomeBookButton").addEventListener("click", () => {
        showPage("search");
    });

    $("newBookingButton").addEventListener("click", () => {
        showPage("search");
    });

    $("quickBookingButton").addEventListener("click", () => {
        showPage("search");
    });

    $("quickSearchButton").addEventListener("click", () => {
        showPage("search");
    });

    roomResults.addEventListener("click", event => {
        const button = event.target.closest(".book-room-button");

        if (!button) return;

        openBookingModal(button.dataset.roomId);
    });

    // =====================================
    // 11. BOOKING CONFLICT CHECK
    // =====================================

    function hasConflict(roomId, date, start, end) {
        return bookings.some(booking => {
            if (booking.roomId !== roomId) return false;
            if (booking.date !== date) return false;

            if (
                booking.status !== "Pending" &&
                booking.status !== "Approved"
            ) {
                return false;
            }

            return start < booking.end && end > booking.start;
        });
    }

    // =====================================
    // 12. SUBMIT BOOKING
    // =====================================

    bookingForm.addEventListener("submit", event => {
        event.preventDefault();

        const roomId = $("selectedRoomId").value;
        const date = $("bookingDate").value;
        const start = $("startTime").value;
        const end = $("endTime").value;
        const purpose = $("purpose").value.trim();
        const recurring = $("recurring").checked;

        const room = rooms.find(item => item.id === roomId);

        if (!room) {
            alert("Please select a classroom first.");
            return;
        }

        if (!date || !start || !end || !purpose) {
            alert("Please complete all required fields.");
            return;
        }

        if (date < getDateAfter(0)) {
            alert("You cannot book a past date.");
            return;
        }

        if (start >= end) {
            alert("End time must be later than start time.");
            return;
        }

        if (!send("book", { roomId, date, start, end, purpose, recurring })) return;

        alert(
            recurring
                ? "Your four weekly booking requests have been submitted!"
                : "Your booking request has been submitted!"
        );

        closeBookingModal();
        updateDashboard();
        renderBookings();
        showPage("bookings");
    });

    // =====================================
    // 13. DISPLAY ALL BOOKINGS
    // =====================================

    function renderBookings() {
        const table = $("allBookings");

        const sortedBookings = [...bookings].sort((a, b) =>
            a.date.localeCompare(b.date)
        );

        if (!sortedBookings.length) {
            table.innerHTML = `
                <tr><td colspan="7">You have no booking requests yet.</td></tr>
            `;
            return;
        }

        table.innerHTML = sortedBookings.map(booking => {
            let action = "-";

            if (
                booking.status === "Pending" ||
                booking.status === "Approved"
            ) {
                action = `
                    <button class="cancel-button"
                        data-booking-id="${escapeHTML(booking.id)}">
                        Cancel
                    </button>
                `;
            }

            return `
                <tr>
                    <td>${escapeHTML(booking.id)}</td>
                    <td>${escapeHTML(booking.roomName)}</td>
                    <td>${escapeHTML(booking.date)}</td>
                    <td>${escapeHTML(booking.start)} - ${escapeHTML(booking.end)}</td>
                    <td>${escapeHTML(booking.purpose)}</td>
                    <td>
                        <span class="status ${escapeHTML(booking.status)}">
                            ${escapeHTML(booking.status)}
                        </span>
                    </td>
                    <td>${action}</td>
                </tr>
            `;
        }).join("");
    }

    // =====================================
    // 14. CANCEL BOOKING
    // =====================================

    $("allBookings").addEventListener("click", event => {
        const button = event.target.closest(".cancel-button");

        if (!button) return;

        const booking = bookings.find(item =>
            item.id === button.dataset.bookingId
        );

        if (!booking) return;

        if (
            booking.status !== "Pending" &&
            booking.status !== "Approved"
        ) {
            alert("This booking cannot be cancelled.");
            return;
        }

        if (!confirm("Are you sure you want to cancel this booking?")) {
            return;
        }

        if (!send("cancel", { id: booking.id })) return;
        renderBookings();
        updateDashboard();

        alert("Booking cancelled successfully.");
    });

    // =====================================
    // 15. INITIALIZE DASHBOARD
    // =====================================

    renderRooms(rooms);
    renderBookings();
    updateDashboard();

});
