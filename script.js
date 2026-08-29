document.addEventListener('DOMContentLoaded', () => {
    // Smooth scrolling for navigation links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            
            const targetId = this.getAttribute('href');
            const targetElement = document.querySelector(targetId);
            
            if (targetElement) {
                targetElement.scrollIntoView({
                    behavior: 'smooth'
                });
            }
            
            // Close mobile sidebar if open
            const navLinks = document.getElementById('nav-links');
            if (navLinks && navLinks.classList.contains('active')) {
                navLinks.classList.remove('active');
            }
        });
    });

    // Mobile Sidebar Toggle
    const hamburger = document.getElementById('hamburger');
    const navLinks = document.getElementById('nav-links');
    if (hamburger && navLinks) {
        hamburger.addEventListener('click', () => {
            navLinks.classList.toggle('active');
        });

        // Close mobile sidebar when any link inside it is clicked
        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                navLinks.classList.remove('active');
            });
        });
    }

    // Add scroll event listener for navbar auto-hide and opacity
    const navbar = document.querySelector('.navbar');
    let lastScrollTop = 0;
    
    window.addEventListener('scroll', () => {
        let scrollTop = window.scrollY || document.documentElement.scrollTop;
        
        // Keep navbar transparent always
        navbar.style.background = 'transparent';
        navbar.style.backdropFilter = 'none';
        
        if (scrollTop > lastScrollTop && scrollTop > 100) {
            navbar.style.transform = 'translateY(-100%)';
        } else {
            navbar.style.transform = 'translateY(0)';
        }
        lastScrollTop = scrollTop;
    });

    // Booking Page: Set default date picker to upcoming weekend
    const dateInput = document.getElementById('event-date');
    if (dateInput) {
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 14);
        dateInput.value = futureDate.toISOString().split('T')[0];
    }
});

// Booking Page Logic
function selectTier(name, price, cardElement) {
    document.querySelectorAll('.tier-card').forEach(card => card.classList.remove('selected'));
    if (cardElement) cardElement.classList.add('selected');
    
    const summaryName = document.getElementById('summary-name');
    const summaryPrice = document.getElementById('summary-price');
    if (summaryName) summaryName.textContent = name;
    if (summaryPrice) {
        summaryPrice.innerHTML = `${price} <small style="font-size:1rem; font-family:'Plus Jakarta Sans', sans-serif; color:var(--text-muted); font-weight:400;">(${name})</small>`;
    }
}

function handleBooking() {
    const summaryName = document.getElementById('summary-name');
    if (summaryName) {
        alert(`Thank you! Your inquiry for ${summaryName.textContent} has been initiated.`);
    }
}

// Tab Logic
function openAboutTab(evt, tabName) {
    let i, tabcontent, tablinks;
    tabcontent = document.getElementsByClassName("tab-content");
    for (i = 0; i < tabcontent.length; i++) {
        tabcontent[i].style.display = "none";
    }
    tablinks = document.getElementsByClassName("tab-btn");
    for (i = 0; i < tablinks.length; i++) {
        tablinks[i].className = tablinks[i].className.replace(" active", "");
    }
    document.getElementById(tabName).style.display = "block";
    evt.currentTarget.className += " active";
}
