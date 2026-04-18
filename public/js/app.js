// 加载商品列表
async function loadProducts() {
  const grid = document.getElementById('productGrid');
  
  try {
    const response = await fetch('/api/products');
    const products = await response.json();
    
    if (products.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <p>🏪 暂无商品</p>
          <p style="font-size: 14px;">商家正在上架中，敬请期待...</p>
        </div>
      `;
      return;
    }
    
    grid.innerHTML = products.map(product => `
      <div class="product-card">
        ${product.image 
          ? `<img src="${product.image}" alt="${product.name}" class="product-image">` 
          : `<div class="product-image" style="display:flex;align-items:center;justify-content:center;color:#999;font-size:48px;">🐟</div>`
        }
        <div class="product-info">
          <h3 class="product-name">${product.name}</h3>
          ${product.description ? `<p class="product-desc">${product.description}</p>` : ''}
          <div class="product-price">
            ¥${product.price.toFixed(2)}
            <span class="unit">/${product.unit || '斤'}</span>
          </div>
        </div>
      </div>
    `).join('');
    
  } catch (error) {
    console.error('加载商品失败:', error);
    grid.innerHTML = `
      <div class="empty-state">
        <p>❌ 加载失败</p>
        <p style="font-size: 14px;">请刷新页面重试</p>
      </div>
    `;
  }
}

// 页面加载完成后执行
document.addEventListener('DOMContentLoaded', loadProducts);

// 平滑滚动
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', function(e) {
    e.preventDefault();
    const target = document.querySelector(this.getAttribute('href'));
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  });
});
