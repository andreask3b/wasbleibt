/**
 * WasBleibt.at - Austrian Tax & Benefits Calculator
 * Main application entry point
 */

// Initialize application when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
    // Load benefits data from JSON
    await BenefitsCalculator.loadData();

    const dataYear = BenefitsCalculator.data?.year || BenefitsCalculator.data?._meta?.year || TaxCalculator.YEAR;

    const dataYearBadge = document.getElementById('dataYearBadge');
    if (dataYearBadge) {
        dataYearBadge.textContent = `Rechenstand ${dataYear}`;
    }

    // Initialize form manager
    FormManager.init();
});

// Smooth scroll for anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});
