
/* =========================================
   SCBRMS JAVASCRIPT
========================================= */

document.addEventListener("DOMContentLoaded", function () {

    // LOGIN FORM
    const loginForm = document.getElementById("loginForm");

    if (loginForm) {
        loginForm.addEventListener("submit", function (event) {
            event.preventDefault();

            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value.trim();

            if (!email || !password) {
                alert("Please enter your email and password.");
                return;
            }

            const result = api("login", { email, password: document.getElementById("password").value });
            if (result) location.href = result.home;
        });
    }

    // STUDENT DASHBOARD
    const studentPages = document.querySelectorAll(".student-page");
    const studentLinks = document.querySelectorAll(".student-nav-link");
    const pageTitle = document.getElementById("studentPageTitle");

    function showPage(pageId) {
        studentPages.forEach(page => {
            page.classList.toggle("active", page.id === pageId);
        });

        studentLinks.forEach(link => {
            link.classList.toggle("active", link.dataset.page === pageId);
        });

        const activeLink = document.querySelector(
            `.student-nav-link[data-page="${pageId}"]`
        );

        if (pageTitle && activeLink) {
            pageTitle.textContent = activeLink.textContent.trim().replace(/^[^\w]+/, "");
        }

        document.getElementById("studentSidebar")?.classList.remove("open");
    }

    studentLinks.forEach(link => {
        link.addEventListener("click", function (event) {
            event.preventDefault();
            showPage(this.dataset.page);
        });
    });

    document.querySelectorAll("[data-target]").forEach(button => {
        button.addEventListener("click", function () {
            showPage(this.dataset.target);
        });
    });

    // MOBILE MENU
    const menuToggle = document.getElementById("menuToggle");

    if (menuToggle) {
        menuToggle.addEventListener("click", function () {
            document.getElementById("studentSidebar").classList.toggle("open");
        });
    }

    if (!document.querySelector(".student-page")) return;
    let S = api("state");
    if (!S) return;
    const rooms = S.rooms;
    const named = list => list.map(b => ({ ...b, room: b.roomName }));
    let bookings = named(S.bookings);
    const esc = v => String(v).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
    function send(name, data) {
        const result = api(name, data);
        if (!result) return false;
        S = result; bookings = named(S.bookings); renderBookings();
        return true;
    }

    const recentBookings = document.getElementById("recentBookings");
    const allBookings = document.getElementById("allBookings");

    function renderBookings() {

        const counts = {
            Approved: 0,
            Pending: 0,
            Rejected: 0
        };

        bookings.forEach(booking => {
            counts[booking.status]++;
        });

        document.getElementById("totalBookings").textContent = bookings.length;
        document.getElementById("approvedBookings").textContent = counts.Approved;
        document.getElementById("pendingBookings").textContent = counts.Pending;
        document.getElementById("rejectedBookings").textContent = counts.Rejected;

        if (recentBookings) {
            recentBookings.innerHTML = bookings.slice(-5).reverse().map(booking => `
                <tr>
                    <td>${booking.id}</td>
                    <td>${esc(booking.room)}</td>
                    <td>${booking.date}</td>
                    <td>${booking.start} - ${booking.end}</td>
                    <td><span class="status ${booking.status}">${booking.status}</span></td>
                </tr>
            `).join("");
        }

        if (allBookings) {
            allBookings.innerHTML = bookings.map(booking => `
                <tr>
                    <td>${booking.id}</td>
                    <td>${esc(booking.room)}</td>
                    <td>${booking.date}</td>
                    <td>${booking.start} - ${booking.end}</td>
                    <td><span class="status ${booking.status}">${booking.status}</span></td>
                    <td>
                        ${booking.status !== "Rejected" && booking.status !== "Cancelled"
                            ? `<button class="cancel-booking" data-id="${booking.id}">Cancel</button>`
                            : booking.status}
                    </td>
                </tr>
            `).join("");
        }
    }

    // CANCEL BOOKING - DEMO ONLY
    if (allBookings) {
        allBookings.addEventListener("click", function (event) {
            const button = event.target.closest(".cancel-booking");

            if (!button) return;

            const booking = bookings.find(item => item.id === button.dataset.id);

            if (!booking) return;

            if (booking.date < getLocalDate()) {
                alert("This booking date has passed.");
                return;
            }

            if (confirm("Are you sure you want to cancel this booking?")) {
                send("cancel", { id: booking.id });
            }
        });
    }

    // DISPLAY CLASSROOMS
    const roomResults = document.getElementById("roomResults");

    function renderRooms(filteredRooms = rooms) {
        if (!roomResults) return;

        if (filteredRooms.length === 0) {
            roomResults.innerHTML = "<p>No matching classrooms found.</p>";
            return;
        }

        roomResults.innerHTML = filteredRooms.map(room => `
            <div class="room-card">
                <div class="room-icon">🏫</div>
                <h3>${esc(room.name)}</h3>
                <p>Type: ${esc(room.type)}</p>
                <p>Capacity: ${room.capacity} people</p>
                <p>Building: ${esc(room.building)}</p>
                <p>Equipment: ${esc(room.equipment)}</p>
                <button class="search-button book-room" data-id="${room.id}">
                    Request Booking
                </button>
            </div>
        `).join("");
    }

    renderRooms();

    // SEARCH CLASSROOMS
    const classroomSearch = document.getElementById("classroomSearch");

    if (classroomSearch) {
        classroomSearch.addEventListener("submit", function (event) {
            event.preventDefault();

            const type = document.getElementById("roomType").value;
            const capacity = Number(document.getElementById("roomCapacity").value) || 0;
            const building = document.getElementById("roomBuilding").value.toLowerCase();

            const filteredRooms = rooms.filter(room => {
                return (!type || room.type === type) &&
                    room.capacity >= capacity &&
                    room.building.toLowerCase().includes(building);
            });

            renderRooms(filteredRooms);
        });
    }

    // BOOKING MODAL
    const bookingModal = document.getElementById("bookingModal");
    const bookingForm = document.getElementById("bookingForm");

    if (roomResults) {
        roomResults.addEventListener("click", function (event) {
            const button = event.target.closest(".book-room");

            if (!button) return;

            const room = rooms.find(item => item.id === button.dataset.id);

            if (!room) return;

            document.getElementById("selectedRoom").value = room.id;
            document.getElementById("selectedRoomName").textContent = room.name;

            bookingModal.classList.add("show");
        });
    }

    document.getElementById("closeModal")?.addEventListener("click", function () {
        bookingModal.classList.remove("show");
    });

    if (bookingModal) {
        bookingModal.addEventListener("click", function (event) {
            if (event.target === bookingModal) {
                bookingModal.classList.remove("show");
            }
        });
    }

    function getLocalDate() {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    // SUBMIT BOOKING REQUEST - DEMO ONLY
    if (bookingForm) {
        const bookingDate = document.getElementById("bookingDate");
        bookingDate.min = getLocalDate();

        bookingForm.addEventListener("submit", function (event) {
            event.preventDefault();

            const roomId = document.getElementById("selectedRoom").value;
            const date = bookingDate.value;
            const start = document.getElementById("startTime").value;
            const end = document.getElementById("endTime").value;
            const purpose = document.getElementById("bookingPurpose").value.trim();

            if (!date || !start || !end || !purpose) {
                alert("Please complete all booking fields.");
                return;
            }

            if (date < getLocalDate()) {
                alert("You cannot book a date in the past.");
                return;
            }

            if (start >= end) {
                alert("End time must be later than start time.");
                return;
            }

            const room = rooms.find(item => item.id === roomId);

            if (!room) return;

            if (!send("book", { roomId, date, start, end, purpose })) return;

            bookingForm.reset();
            bookingModal.classList.remove("show");

            showPage("bookings");

            alert("Your booking request has been submitted!");
        });
    }

    renderBookings();

});
