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
    
    // XSS Prevention Utility
    function escapeHTML(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // Load Feedbacks on Index Page
    const feedbackGrid = document.getElementById('feedback-grid');
    if (feedbackGrid) {
        fetch('/api/feedbacks')
            .then(res => res.json())
            .then(feedbacks => {
                if (feedbacks && feedbacks.length > 0) {
                    document.getElementById('feedback-testimonials').style.display = 'block';
                    feedbacks.forEach(fb => {
                        const stars = parseInt(fb.rating) || 5;
                        let starsHtml = '';
                        for(let i=0; i<5; i++) {
                            starsHtml += `<i class="${i < stars ? 'fas' : 'far'} fa-star" style="color: var(--accent);"></i>`;
                        }
                        
                        const date = new Date(fb.created_at).toLocaleDateString();
                        
                        const card = document.createElement('div');
                        card.style.background = 'rgba(255,255,255,0.03)';
                        card.style.border = '1px solid rgba(220,163,80,0.1)';
                        card.style.borderRadius = '16px';
                        card.style.padding = '24px';
                        card.style.display = 'flex';
                        card.style.flexDirection = 'column';
                        card.style.gap = '15px';
                        
                        card.innerHTML = `
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <div style="display: flex; gap: 4px; font-size: 0.9rem;">
                                    ${starsHtml}
                                </div>
                                <span style="color: var(--text-muted); font-size: 0.8rem;">${date}</span>
                            </div>
                            <p style="color: #fff; font-size: 0.95rem; line-height: 1.6; font-style: italic;">"${escapeHTML(fb.feedback_text)}"</p>
                            <div style="margin-top: auto; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 15px;">
                                <strong style="color: var(--accent); font-size: 0.9rem;">${escapeHTML(fb.name)}</strong>
                            </div>
                        `;
                        feedbackGrid.appendChild(card);
                    });
                }
            })
            .catch(err => console.error('Failed to load feedbacks:', err));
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

// Removed duplicate handleBooking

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
