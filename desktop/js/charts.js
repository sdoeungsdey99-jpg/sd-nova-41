/**
 * Bostar Desktop ERP - Zero-dependency High Performance Canvas Chart Engine
 * Works 100% offline, crystal crisp on Retina/HiDPI screens.
 */

const BostarCharts = {
  // Render Area / Line Trend Chart
  renderTrendChart(canvasId, labels, dataPoints, isDarkMode = true) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    
    // Resize for high DPI
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    
    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    if (!dataPoints || dataPoints.length === 0) return;

    const padLeft = 55;
    const padRight = 20;
    const padTop = 30;
    const padBottom = 40;

    const chartW = w - padLeft - padRight;
    const chartH = h - padTop - padBottom;

    const maxVal = Math.max(...dataPoints, 100) * 1.15;
    const minVal = 0;

    // Grid lines
    const gridCount = 4;
    ctx.lineWidth = 1;
    ctx.strokeStyle = isDarkMode ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.07)';
    ctx.fillStyle = isDarkMode ? '#64748B' : '#94A3B8';
    ctx.font = '11px Kantumruy Pro, sans-serif';
    ctx.textAlign = 'right';

    for (let i = 0; i <= gridCount; i++) {
      const y = padTop + (chartH / gridCount) * i;
      const val = Math.round(maxVal - (maxVal / gridCount) * i);
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(w - padRight, y);
      ctx.stroke();
      ctx.fillText('$' + val, padLeft - 10, y + 4);
    }

    // Points calculation
    const points = dataPoints.map((val, idx) => {
      const x = padLeft + (chartW / (dataPoints.length - 1 || 1)) * idx;
      const y = padTop + chartH - ((val - minVal) / (maxVal - minVal)) * chartH;
      return { x, y, val };
    });

    // Fill Gradient (Gold / Amber)
    const gradient = ctx.createLinearGradient(0, padTop, 0, padTop + chartH);
    gradient.addColorStop(0, 'rgba(212, 175, 55, 0.38)');
    gradient.addColorStop(1, 'rgba(212, 175, 55, 0.0)');

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 0; i < points.length - 1; i++) {
      const xc = (points[i].x + points[i + 1].x) / 2;
      const yc = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
    }
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    ctx.lineTo(points[points.length - 1].x, padTop + chartH);
    ctx.lineTo(points[0].x, padTop + chartH);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Stroke line
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 0; i < points.length - 1; i++) {
      const xc = (points[i].x + points[i + 1].x) / 2;
      const yc = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
    }
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Data dots & X labels
    ctx.textAlign = 'center';
    points.forEach((pt, i) => {
      // Glow dot
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#FFD700';
      ctx.fill();
      ctx.strokeStyle = '#070D18';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Label (Show subset to avoid clutter)
      if (dataPoints.length <= 10 || i % Math.ceil(dataPoints.length / 7) === 0 || i === dataPoints.length - 1) {
        ctx.fillStyle = isDarkMode ? '#94A3B8' : '#64748B';
        ctx.fillText(labels[i] || '', pt.x, h - padBottom + 18);
      }
    });
  },

  // Render Bar Chart for Products
  renderBarChart(canvasId, categories, values, isDarkMode = true) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    if (!values || values.length === 0) return;

    const padLeft = 45;
    const padRight = 20;
    const padTop = 30;
    const padBottom = 40;

    const chartW = w - padLeft - padRight;
    const chartH = h - padTop - padBottom;
    const maxVal = Math.max(...values, 10) * 1.2;

    const barWidth = Math.min(38, chartW / (values.length * 1.8));
    const step = chartW / values.length;

    // Axis grid
    ctx.strokeStyle = isDarkMode ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padLeft, padTop + chartH);
    ctx.lineTo(w - padRight, padTop + chartH);
    ctx.stroke();

    values.forEach((val, i) => {
      const barH = (val / maxVal) * chartH;
      const x = padLeft + i * step + (step - barWidth) / 2;
      const y = padTop + chartH - barH;

      // Bar rounded top
      const radius = 4;
      ctx.beginPath();
      ctx.moveTo(x, padTop + chartH);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.lineTo(x + barWidth - radius, y);
      ctx.quadraticCurveTo(x + barWidth, y, x + barWidth, y + radius);
      ctx.lineTo(x + barWidth, padTop + chartH);
      ctx.closePath();

      // Colors
      const colors = ['#D4AF37', '#10B981', '#3B82F6', '#F59E0B', '#8B5CF6'];
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();

      // Value label on top
      ctx.fillStyle = isDarkMode ? '#F1F5F9' : '#0F172A';
      ctx.font = '600 11px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(val.toString(), x + barWidth / 2, y - 6);

      // Category label bottom
      ctx.fillStyle = isDarkMode ? '#94A3B8' : '#64748B';
      ctx.font = '12px Kantumruy Pro, sans-serif';
      ctx.fillText(categories[i] || '', x + barWidth / 2, padTop + chartH + 18);
    });
  },

  // Render Donut Chart for Delivery / Status
  renderDonutChart(canvasId, segments, isDarkMode = true) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;

    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    const total = segments.reduce((sum, s) => sum + s.value, 0);
    if (total === 0) return;

    const centerX = w / 2;
    const centerY = h / 2 - 10;
    const outerRadius = Math.min(centerX, centerY) - 15;
    const innerRadius = outerRadius * 0.65;

    let currentAngle = -Math.PI / 2;

    segments.forEach(seg => {
      const sliceAngle = (seg.value / total) * 2 * Math.PI;

      ctx.beginPath();
      ctx.arc(centerX, centerY, outerRadius, currentAngle, currentAngle + sliceAngle);
      ctx.arc(centerX, centerY, innerRadius, currentAngle + sliceAngle, currentAngle, true);
      ctx.closePath();

      ctx.fillStyle = seg.color;
      ctx.fill();

      currentAngle += sliceAngle;
    });

    // Center total text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isDarkMode ? '#F1F5F9' : '#0F172A';
    ctx.font = '700 20px Plus Jakarta Sans, sans-serif';
    ctx.fillText(total.toString(), centerX, centerY - 4);

    ctx.fillStyle = isDarkMode ? '#94A3B8' : '#64748B';
    ctx.font = '500 11px Kantumruy Pro, sans-serif';
    ctx.fillText('សរុប Orders', centerX, centerY + 16);
  }
};
if (typeof window !== 'undefined') window.BostarCharts = BostarCharts;
