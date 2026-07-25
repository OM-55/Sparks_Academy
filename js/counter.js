/* ==========================================================================
   SPARKS ACADEMY - ANIMATED COUNTER MODULE
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const statNumbers = document.querySelectorAll('.stat-number');
  
  if (!statNumbers.length) return;

  const animateCounter = (el) => {
    const target = parseInt(el.getAttribute('data-target') || el.innerText, 10);
    const prefix = el.getAttribute('data-prefix') || '';
    const suffix = el.getAttribute('data-suffix') || '';
    const duration = 2000; // 2 seconds
    const frameRate = 1000 / 60; // 60 FPS
    const totalFrames = Math.round(duration / frameRate);
    
    let frame = 0;
    
    const countUp = () => {
      frame++;
      // Ease out quad formula for smooth decelerating count
      const progress = frame / totalFrames;
      const currentCount = Math.round(target * (1 - Math.pow(1 - progress, 3)));
      
      el.innerText = `${prefix}${currentCount}${suffix}`;
      
      if (frame < totalFrames) {
        requestAnimationFrame(countUp);
      } else {
        el.innerText = `${prefix}${target}${suffix}`;
      }
    };
    
    countUp();
  };

  const observerOptions = {
    threshold: 0.5
  };

  const counterObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, observerOptions);

  statNumbers.forEach(num => counterObserver.observe(num));
});
