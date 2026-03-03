// Credenciais padrão
const defaultCredentials = {
    username: 'admin',
    password: '1234'
};

// Inicialização
document.addEventListener('DOMContentLoaded', function() {
    const currentUser = localStorage.getItem('currentUser');
    
    if (currentUser) {
        showDashboard();
        loadAllData();
    } else {
        showLogin();
    }
    
    // Event listeners
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    const addProductForm = document.getElementById('addProductForm');
    if (addProductForm) {
        addProductForm.addEventListener('submit', handleAddProduct);
    }
    
    const addSaleForm = document.getElementById('addSaleForm');
    if (addSaleForm) {
        addSaleForm.addEventListener('submit', handleAddSale);
    }
    
    const addSupplierForm = document.getElementById('addSupplierForm');
    if (addSupplierForm) {
        addSupplierForm.addEventListener('submit', handleAddSupplier);
    }
    
    const addCategoryForm = document.getElementById('addCategoryForm');
    if (addCategoryForm) {
        addCategoryForm.addEventListener('submit', handleAddCategory);
    }
    
    const configAlertsForm = document.getElementById('configAlertsForm');
    if (configAlertsForm) {
        configAlertsForm.addEventListener('submit', handleConfigAlerts);
    }
    
    // Event listener para buscar produto ao pressionar Enter
    const searchProductInput = document.getElementById('searchProductInput');
    if (searchProductInput) {
        searchProductInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                searchProductDatabase();
            }
        });
    }
});

// ============ AUTENTICAÇÃO ============

function handleLogin(event) {
    event.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    if (username === defaultCredentials.username && password === defaultCredentials.password) {
        localStorage.setItem('currentUser', username);
        document.getElementById('username').value = '';
        document.getElementById('password').value = '';
        showDashboard();
        loadAllData();
    } else {
        showAlert('alertLogin', 'Usuário ou senha incorretos!', 'error');
    }
}

function logout() {
    localStorage.removeItem('currentUser');
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
    showLogin();
}

function showLogin() {
    document.getElementById('loginContainer').style.display = 'flex';
    document.getElementById('dashboard').style.display = 'none';
}

function showDashboard() {
    document.getElementById('loginContainer').style.display = 'none';
    document.getElementById('dashboard').style.display = 'block';
}

// ============ NAVEGAÇÃO DE ABAS ============

function switchTab(tabName) {
    const contents = document.querySelectorAll('.tab-content');
    contents.forEach(content => content.classList.remove('active'));
    
    const buttons = document.querySelectorAll('.tab-btn');
    buttons.forEach(btn => btn.classList.remove('active'));
    
    document.getElementById(tabName + '-tab').classList.add('active');
    event.target.classList.add('active');
    
    if (tabName === 'dashboard') {
        loadDashboard();
    } else if (tabName === 'produtos') {
        loadInventory();
    } else if (tabName === 'vendas') {
        loadSales();
        populateSaleProducts();
    } else if (tabName === 'estoque') {
        loadAnalysis();
    } else if (tabName === 'fornecedores') {
        loadSuppliers();
    } else if (tabName === 'categorias') {
        loadCategories();
    } else if (tabName === 'alertas') {
        loadAlerts();
        populateAlertProducts();
    }
}

// ============ CARREGAR TODOS OS DADOS ============

function loadAllData() {
    loadDashboard();
    populateSupplierSelect();
    populateCategorySelect();
    loadCategories();
    loadSuppliers();
    loadInventory();
    loadSales();
}

// ============ DASHBOARD PRINCIPAL ============

function loadDashboard() {
    const products = getProducts();
    const sales = getSales();
    
    const totalProducts = products.length;
    const totalValue = products.reduce((sum, p) => sum + (p.quantity * p.costPrice), 0);
    const lowStockCount = products.filter(p => p.quantity <= p.minQuantity).length;
    
    const now = new Date();
    const monthSales = sales
        .filter(s => {
            const saleDate = new Date(s.date);
            return saleDate.getMonth() === now.getMonth() && saleDate.getFullYear() === now.getFullYear();
        })
        .reduce((sum, s) => sum + (s.quantity * s.price), 0);
    
    document.getElementById('totalProducts').textContent = totalProducts;
    document.getElementById('totalValue').textContent = 'R$ ' + totalValue.toFixed(2);
    document.getElementById('lowStockCount').textContent = lowStockCount;
    document.getElementById('monthSales').textContent = 'R$ ' + monthSales.toFixed(2);
    
    const salesByProduct = {};
    sales.forEach(s => {
        if (!salesByProduct[s.productId]) {
            salesByProduct[s.productId] = { quantity: 0, value: 0, productName: s.productName };
        }
        salesByProduct[s.productId].quantity += s.quantity;
        salesByProduct[s.productId].value += s.quantity * s.price;
    });
    
    const topSalesBody = document.getElementById('topSalesBody');
    topSalesBody.innerHTML = '';
    
    Object.values(salesByProduct)
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5)
        .forEach(sale => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${sale.productName}</td>
                <td>${sale.quantity} un</td>
                <td>R$ ${sale.value.toFixed(2)}</td>
            `;
            topSalesBody.appendChild(row);
        });
    
    const criticalStockBody = document.getElementById('criticalStockBody');
    criticalStockBody.innerHTML = '';
    
    products
        .filter(p => p.quantity <= p.minQuantity)
        .forEach(product => {
            const row = document.createElement('tr');
            row.className = 'low-stock';
            row.innerHTML = `
                <td>${product.name}</td>
                <td>${product.quantity}</td>
                <td>${product.minQuantity}</td>
            `;
            criticalStockBody.appendChild(row);
        });
}

// ============ PRODUTOS ============

function handleAddProduct(event) {
    event.preventDefault();
    
    const productName = document.getElementById('productName').value;
    const productBarcode = document.getElementById('productBarcode').value;
    const categoryId = document.getElementById('productCategory').value;
    const supplierId = document.getElementById('productSupplier').value;
    const productQuantity = parseInt(document.getElementById('productQuantity').value);
    const minQuantity = parseInt(document.getElementById('minQuantity').value);
    const costPrice = parseFloat(document.getElementById('productPrice').value);
    const salePrice = parseFloat(document.getElementById('productSalePrice').value);
    const description = document.getElementById('productDescription').value || '';
    
    if (!productName || !categoryId || !supplierId || !productQuantity || !minQuantity || !costPrice || !salePrice) {
        showAlert('alertProduto', 'Preencha todos os campos!', 'error');
        return;
    }
    
    const products = getProducts();
    const categories = getCategories();
    const suppliers = getSuppliers();
    
    const categoryName = categories.find(c => c.id == categoryId)?.name || 'Sem categoria';
    const supplierName = suppliers.find(s => s.id == supplierId)?.name || 'Sem fornecedor';
    
    const existingProduct = products.find(p => p.name.toLowerCase() === productName.toLowerCase());
    
    if (existingProduct) {
        existingProduct.quantity += productQuantity;
        if (!existingProduct.description) {
            existingProduct.description = description;
        }
    } else {
        products.push({
            id: Date.now(),
            name: productName,
            barcode: productBarcode || null,
            categoryId: categoryId,
            categoryName: categoryName,
            supplierId: supplierId,
            quantity: productQuantity,
            minQuantity: minQuantity,
            costPrice: costPrice,
            salePrice: salePrice,
            description: description
        });
        
        recordMovement(productQuantity, 'Entrada', productName, Date.now());
    }
    
    saveProducts(products);
    document.getElementById('addProductForm').reset();
    loadInventory();
    loadDashboard();
    showAlert('alertProduto', 'Produto adicionado com sucesso!', 'success');
}

function loadInventory() {
    const products = getProducts();
    const inventoryBody = document.getElementById('inventoryBody');
    
    inventoryBody.innerHTML = '';
    
    products.forEach(product => {
        const row = document.createElement('tr');
        row.className = product.quantity <= product.minQuantity ? 'low-stock' : '';
        row.innerHTML = `
            <td>${product.name}</td>
            <td>${product.barcode ? `<code style="background: #f0f9ff; padding: 2px 6px; border-radius: 4px; font-size: 11px;">${product.barcode}</code>` : '-'}</td>
            <td>${product.categoryName}</td>
            <td>${product.quantity}</td>
            <td>R$ ${product.costPrice.toFixed(2)}</td>
            <td>R$ ${product.salePrice.toFixed(2)}</td>
            <td>
                <button class="btn-small btn-edit" onclick="editProduct(${product.id})">Editar</button>
                <button class="btn-small btn-delete" onclick="deleteProduct(${product.id})">Deletar</button>
            </td>
        `;
        inventoryBody.appendChild(row);
    });
}

function editProduct(id) {
    const products = getProducts();
    const product = products.find(p => p.id === id);
    
    if (product) {
        const newQuantity = prompt('Nova quantidade:', product.quantity);
        const newMinQuantity = prompt('Nova quantidade mínima:', product.minQuantity);
        const newCostPrice = prompt('Novo preço de custo:', product.costPrice);
        const newSalePrice = prompt('Novo preço de venda:', product.salePrice);
        
        if (newQuantity !== null && newMinQuantity !== null && newCostPrice !== null && newSalePrice !== null) {
            const oldQuantity = product.quantity;
            product.quantity = parseInt(newQuantity);
            product.minQuantity = parseInt(newMinQuantity);
            product.costPrice = parseFloat(newCostPrice);
            product.salePrice = parseFloat(newSalePrice);
            
            saveProducts(products);
            loadInventory();
            loadDashboard();
            
            const diff = product.quantity - oldQuantity;
            if (diff !== 0) {
                recordMovement(Math.abs(diff), diff > 0 ? 'Entrada' : 'Saída', product.name, Date.now());
            }
        }
    }
}

function deleteProduct(id) {
    if (confirm('Tem certeza que deseja deletar este produto?')) {
        let products = getProducts();
        products = products.filter(p => p.id !== id);
        saveProducts(products);
        loadInventory();
        loadDashboard();
    }
}

// ============ VENDAS ============

function handleAddSale(event) {
    event.preventDefault();
    
    const productId = parseInt(document.getElementById('saleProduct').value);
    const saleQuantity = parseInt(document.getElementById('saleQuantity').value);
    const salePrice = parseFloat(document.getElementById('salePrice').value);
    
    if (!productId || !saleQuantity || !salePrice) {
        showAlert('alertVenda', 'Preencha todos os campos!', 'error');
        return;
    }
    
    const products = getProducts();
    const product = products.find(p => p.id === productId);
    
    if (!product) {
        showAlert('alertVenda', 'Produto não encontrado!', 'error');
        return;
    }
    
    if (product.quantity < saleQuantity) {
        showAlert('alertVenda', 'Quantidade insuficiente em estoque!', 'error');
        return;
    }
    
    product.quantity -= saleQuantity;
    saveProducts(products);
    
    const sales = getSales();
    sales.push({
        id: Date.now(),
        productId: productId,
        productName: product.name,
        quantity: saleQuantity,
        price: salePrice,
        date: new Date().toISOString(),
        total: saleQuantity * salePrice
    });
    
    saveSales(sales);
    recordMovement(saleQuantity, 'Saída (Venda)', product.name, Date.now());
    
    document.getElementById('addSaleForm').reset();
    loadSales();
    loadInventory();
    loadDashboard();
    showAlert('alertVenda', 'Venda registrada com sucesso!', 'success');
}

function populateSaleProducts() {
    const products = getProducts();
    const saleProduct = document.getElementById('saleProduct');
    
    saleProduct.innerHTML = '<option value="">Selecione Produto</option>';
    
    products.forEach(product => {
        const option = document.createElement('option');
        option.value = product.id;
        option.textContent = `${product.name} (${product.quantity} em estoque)`;
        saleProduct.appendChild(option);
    });
}

function loadSales() {
    const sales = getSales();
    const salesBody = document.getElementById('salesBody');
    
    salesBody.innerHTML = '';
    
    sales.slice().reverse().forEach(sale => {
        const row = document.createElement('tr');
        const saleDate = new Date(sale.date).toLocaleDateString('pt-BR');
        row.innerHTML = `
            <td>${saleDate}</td>
            <td>${sale.productName}</td>
            <td>${sale.quantity}</td>
            <td>R$ ${sale.price.toFixed(2)}</td>
            <td>R$ ${sale.total.toFixed(2)}</td>
        `;
        salesBody.appendChild(row);
    });
}

// ============ ANÁLISE ============

function loadAnalysis() {
    loadMarginAnalysis();
    loadMovement();
}

function loadMarginAnalysis() {
    const products = getProducts();
    const marginBody = document.getElementById('marginBody');
    
    marginBody.innerHTML = '';
    
    const margins = products.map(p => ({
        name: p.name,
        costPrice: p.costPrice,
        salePrice: p.salePrice,
        margin: ((p.salePrice - p.costPrice) / p.costPrice * 100).toFixed(2)
    })).sort((a, b) => parseFloat(a.margin) - parseFloat(b.margin));
    
    margins.forEach(margin => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${margin.name}</td>
            <td>R$ ${margin.costPrice.toFixed(2)}</td>
            <td>R$ ${margin.salePrice.toFixed(2)}</td>
            <td>${margin.margin}%</td>
        `;
        marginBody.appendChild(row);
    });
}

function loadMovement() {
    const movements = getMovements();
    const movementBody = document.getElementById('movementBody');
    
    movementBody.innerHTML = '';
    
    movements.slice().reverse().slice(0, 20).forEach(movement => {
        const row = document.createElement('tr');
        const date = new Date(movement.timestamp).toLocaleDateString('pt-BR');
        row.innerHTML = `
            <td>${date}</td>
            <td>${movement.productName}</td>
            <td>${movement.type}</td>
            <td>${movement.quantity}</td>
        `;
        movementBody.appendChild(row);
    });
}

// ============ FORNECEDORES ============

function handleAddSupplier(event) {
    event.preventDefault();
    
    const supplierName = document.getElementById('supplierName').value;
    const supplierEmail = document.getElementById('supplierEmail').value;
    const supplierPhone = document.getElementById('supplierPhone').value;
    const supplierAddress = document.getElementById('supplierAddress').value;
    
    if (!supplierName || !supplierEmail || !supplierPhone || !supplierAddress) {
        showAlert('alertFornecedor', 'Preencha todos os campos!', 'error');
        return;
    }
    
    const suppliers = getSuppliers();
    
    suppliers.push({
        id: Date.now(),
        name: supplierName,
        email: supplierEmail,
        phone: supplierPhone,
        address: supplierAddress
    });
    
    saveSuppliers(suppliers);
    document.getElementById('addSupplierForm').reset();
    loadSuppliers();
    populateSupplierSelect();
    showAlert('alertFornecedor', 'Fornecedor adicionado com sucesso!', 'success');
}

function populateSupplierSelect() {
    const suppliers = getSuppliers();
    const productSupplier = document.getElementById('productSupplier');
    
    productSupplier.innerHTML = '<option value="">Selecione Fornecedor</option>';
    suppliers.forEach(supplier => {
        const option = document.createElement('option');
        option.value = supplier.id;
        option.textContent = supplier.name;
        productSupplier.appendChild(option);
    });
}

function loadSuppliers() {
    const suppliers = getSuppliers();
    const suppliersBody = document.getElementById('suppliersBody');
    
    suppliersBody.innerHTML = '';
    
    suppliers.forEach(supplier => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${supplier.name}</td>
            <td>${supplier.email}</td>
            <td>${supplier.phone}</td>
            <td>
                <button class="btn-small btn-delete" onclick="deleteSupplier(${supplier.id})">Deletar</button>
            </td>
        `;
        suppliersBody.appendChild(row);
    });
}

function deleteSupplier(id) {
    if (confirm('Tem certeza que deseja deletar este fornecedor?')) {
        let suppliers = getSuppliers();
        suppliers = suppliers.filter(s => s.id !== id);
        saveSuppliers(suppliers);
        loadSuppliers();
        populateSupplierSelect();
    }
}

// ============ CATEGORIAS ============

function handleAddCategory(event) {
    event.preventDefault();
    
    const categoryName = document.getElementById('categoryName').value;
    const categoryDesc = document.getElementById('categoryDesc').value;
    
    if (!categoryName) {
        showAlert('alertCategoria', 'Preencha o nome da categoria!', 'error');
        return;
    }
    
    const categories = getCategories();
    
    categories.push({
        id: Date.now(),
        name: categoryName,
        description: categoryDesc
    });
    
    saveCategories(categories);
    document.getElementById('addCategoryForm').reset();
    loadCategories();
    populateCategorySelect();
    showAlert('alertCategoria', 'Categoria adicionada com sucesso!', 'success');
}

function populateCategorySelect() {
    const categories = getCategories();
    const productCategory = document.getElementById('productCategory');
    
    productCategory.innerHTML = '<option value="">Selecione Categoria</option>';
    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category.id;
        option.textContent = category.name;
        productCategory.appendChild(option);
    });
}

function loadCategories() {
    const categories = getCategories();
    const categoriesBody = document.getElementById('categoriesBody');
    
    categoriesBody.innerHTML = '';
    
    categories.forEach(category => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${category.name}</td>
            <td>${category.description || '-'}</td>
            <td>
                <button class="btn-small btn-delete" onclick="deleteCategory(${category.id})">Deletar</button>
            </td>
        `;
        categoriesBody.appendChild(row);
    });
}

function deleteCategory(id) {
    if (confirm('Tem certeza que deseja deletar esta categoria?')) {
        let categories = getCategories();
        categories = categories.filter(c => c.id !== id);
        saveCategories(categories);
        loadCategories();
        populateCategorySelect();
    }
}

// ============ RELATÓRIOS ============

function generateReport() {
    const reportType = document.getElementById('reportType').value;
    const reportContent = document.getElementById('reportContent');
    
    if (!reportType) {
        reportContent.innerHTML = '<p style="color: #999;">Selecione um relatório para visualizar</p>';
        return;
    }
    
    let content = '';
    
    switch(reportType) {
        case 'vendas-diarias':
            content = generateDailySalesReport();
            break;
        case 'vendas-mensais':
            content = generateMonthlySalesReport();
            break;
        case 'produtos-lucro':
            content = generateProfitReport();
            break;
        case 'estoque-total':
            content = generateInventoryReport();
            break;
    }
    
    reportContent.innerHTML = content;
}

function generateDailySalesReport() {
    const sales = getSales();
    const now = new Date();
    const today = sales.filter(s => {
        const saleDate = new Date(s.date);
        return saleDate.toDateString() === now.toDateString();
    });
    
    const total = today.reduce((sum, s) => sum + s.total, 0);
    
    return `
        <h3>Vendas do dia ${now.toLocaleDateString('pt-BR')}</h3>
        <p><strong>Total de vendas:</strong> R$ ${total.toFixed(2)}</p>
        <p><strong>Quantidade de transações:</strong> ${today.length}</p>
        <table style="width: 100%; margin-top: 15px; border-collapse: collapse;">
            <thead>
                <tr style="background: #f5f5f5;">
                    <th style="padding: 10px; text-align: left; border-bottom: 1px solid #ddd;">Produto</th>
                    <th style="padding: 10px; text-align: left; border-bottom: 1px solid #ddd;">Quantidade</th>
                    <th style="padding: 10px; text-align: left; border-bottom: 1px solid #ddd;">Total</th>
                </tr>
            </thead>
            <tbody>
                ${today.map(s => `
                    <tr>
                        <td style="padding: 10px; border-bottom: 1px solid #ddd;">${s.productName}</td>
                        <td style="padding: 10px; border-bottom: 1px solid #ddd;">${s.quantity}</td>
                        <td style="padding: 10px; border-bottom: 1px solid #ddd;">R$ ${s.total.toFixed(2)}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function generateMonthlySalesReport() {
    const sales = getSales();
    const now = new Date();
    const monthSales = sales.filter(s => {
        const saleDate = new Date(s.date);
        return saleDate.getMonth() === now.getMonth() && saleDate.getFullYear() === now.getFullYear();
    });
    
    const total = monthSales.reduce((sum, s) => sum + s.total, 0);
    const avgPerDay = total / new Set(monthSales.map(s => new Date(s.date).toDateString())).size;
    
    return `
        <h3>Vendas de ${now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h3>
        <p><strong>Total mensal:</strong> R$ ${total.toFixed(2)}</p>
        <p><strong>Média por dia:</strong> R$ ${avgPerDay.toFixed(2)}</p>
        <p><strong>Total de transações:</strong> ${monthSales.length}</p>
    `;
}

function generateProfitReport() {
    const products = getProducts();
    const sales = getSales();
    
    let html = '<h3>Análise de Lucro por Produto</h3><table style="width: 100%; border-collapse: collapse;"><thead><tr style="background: #f5f5f5;"><th style="padding: 10px; text-align: left; border-bottom: 1px solid #ddd;">Produto</th><th style="padding: 10px; text-align: left; border-bottom: 1px solid #ddd;">Vendido</th><th style="padding: 10px; text-align: left; border-bottom: 1px solid #ddd;">Margem %</th></tr></thead><tbody>';
    
    products.forEach(product => {
        const productSales = sales.filter(s => s.productId === product.id);
        const soldQuantity = productSales.reduce((sum, s) => sum + s.quantity, 0);
        const margin = ((product.salePrice - product.costPrice) / product.costPrice * 100).toFixed(2);
        
        html += `
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #ddd;">${product.name}</td>
                <td style="padding: 10px; border-bottom: 1px solid #ddd;">${soldQuantity} un</td>
                <td style="padding: 10px; border-bottom: 1px solid #ddd;">${margin}%</td>
            </tr>
        `;
    });
    
    return html + '</tbody></table>';
}

function generateInventoryReport() {
    const products = getProducts();
    const total = products.reduce((sum, p) => sum + (p.quantity * p.costPrice), 0);
    
    return `
        <h3>Valor Total do Estoque</h3>
        <p style="font-size: 28px; color: #667eea; font-weight: bold;">R$ ${total.toFixed(2)}</p>
        <p><strong>Total de SKUs:</strong> ${products.length}</p>
        <p><strong>Produtos com baixo estoque:</strong> ${products.filter(p => p.quantity <= p.minQuantity).length}</p>
    `;
}

// ============ ALERTAS ============

function handleConfigAlerts(event) {
    event.preventDefault();
    
    const productId = parseInt(document.getElementById('alertProduct').value);
    const minStock = parseInt(document.getElementById('alertMinStock').value);
    
    if (!productId || !minStock) {
        showAlert('alertConfig', 'Preencha todos os campos!', 'error');
        return;
    }
    
    const products = getProducts();
    const product = products.find(p => p.id === productId);
    
    if (product) {
        product.minQuantity = minStock;
        saveProducts(products);
        loadAlerts();
        showAlert('alertConfig', 'Alerta configurado com sucesso!', 'success');
    }
}

function populateAlertProducts() {
    const products = getProducts();
    const alertProduct = document.getElementById('alertProduct');
    
    alertProduct.innerHTML = '<option value="">Selecione Produto</option>';
    products.forEach(product => {
        const option = document.createElement('option');
        option.value = product.id;
        option.textContent = product.name;
        alertProduct.appendChild(option);
    });
}

function loadAlerts() {
    const products = getProducts();
    const lowStockAlerts = document.getElementById('lowStockAlerts');
    
    lowStockAlerts.innerHTML = '';
    
    const lowStockProducts = products.filter(p => p.quantity <= p.minQuantity);
    
    if (lowStockProducts.length === 0) {
        lowStockAlerts.innerHTML = '<p style="color: #999; padding: 20px;">Todos os produtos estão com estoque adequado!</p>';
    }
    
    lowStockProducts.forEach(product => {
        const alert = document.createElement('div');
        alert.style.cssText = 'background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; border-radius: 5px;';
        alert.innerHTML = `
            <strong>⚠️ ${product.name}</strong>
            <p style="margin: 5px 0;">Estoque atual: <strong>${product.quantity} un</strong></p>
            <p style="margin: 5px 0;">Mínimo recomendado: <strong>${product.minQuantity} un</strong></p>
            <p style="color: #856404; margin: 5px 0; font-size: 12px;">Faltam ${product.minQuantity - product.quantity} un para atingir o mínimo</p>
        `;
        lowStockAlerts.appendChild(alert);
    });
}

// ============ UTILITÁRIOS ============

function showAlert(elementId, message, type) {
    const alert = document.getElementById(elementId);
    if (alert) {
        alert.textContent = message;
        alert.className = `alert ${type}`;
        alert.style.display = 'block';
        
        setTimeout(() => {
            alert.style.display = 'none';
        }, 4000);
    }
}

// ============ LOCALSTORAGE ============

function getProducts() {
    return JSON.parse(localStorage.getItem('products')) || [];
}

function saveProducts(products) {
    localStorage.setItem('products', JSON.stringify(products));
}

function getSales() {
    return JSON.parse(localStorage.getItem('sales')) || [];
}

function saveSales(sales) {
    localStorage.setItem('sales', JSON.stringify(sales));
}

function getSuppliers() {
    return JSON.parse(localStorage.getItem('suppliers')) || [];
}

function saveSuppliers(suppliers) {
    localStorage.setItem('suppliers', JSON.stringify(suppliers));
}

function getCategories() {
    return JSON.parse(localStorage.getItem('categories')) || [];
}

function saveCategories(categories) {
    localStorage.setItem('categories', JSON.stringify(categories));
}

function getMovements() {
    return JSON.parse(localStorage.getItem('movements')) || [];
}

function recordMovement(quantity, type, productName, timestamp) {
    const movements = getMovements();
    movements.push({
        quantity: quantity,
        type: type,
        productName: productName,
        timestamp: timestamp
    });
    localStorage.setItem('movements', JSON.stringify(movements));
}

// ============ BUSCA DE PRODUTOS NA BASE ============

// Buscar produtos na Open Food Facts API
async function searchProductDatabase() {
    const searchInput = document.getElementById('searchProductInput');
    const query = searchInput.value.trim();
    
    if (!query || query.length < 2) {
        alert('Digite pelo menos 2 caracteres para buscar');
        return;
    }
    
    const loadingSpinner = document.getElementById('searchLoadingSpinner');
    const resultsDiv = document.getElementById('searchResults');
    const noResultsDiv = document.getElementById('searchNoResults');
    
    loadingSpinner.style.display = 'block';
    resultsDiv.style.display = 'none';
    noResultsDiv.style.display = 'none';
    
    try {
        // Buscar na Open Food Facts
        const response = await fetch(
            `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&json=1`,
            {
                headers: {
                    'User-Agent': 'Sistema-Estoque/1.0'
                }
            }
        );
        
        const data = await response.json();
        loadingSpinner.style.display = 'none';
        
        if (data.products && data.products.length > 0) {
            displaySearchResults(data.products);
        } else {
            noResultsDiv.style.display = 'block';
        }
        
    } catch (error) {
        console.error('Erro ao buscar produtos:', error);
        loadingSpinner.style.display = 'none';
        noResultsDiv.style.display = 'block';
    }
}

// Exibir resultados de busca
function displaySearchResults(products) {
    const resultsDiv = document.getElementById('searchResults');
    const resultsContainer = document.getElementById('resultsContainer');
    const resultsCount = document.getElementById('resultsCount');
    
    resultsCount.textContent = products.length;
    resultsContainer.innerHTML = '';
    
    // Limitar a 20 resultados
    products.slice(0, 20).forEach((product, index) => {
        const productName = product.product_name || product.product_name_pt || 'Produto sem nome';
        const brand = product.brands || '';
        const category = product.categories_pt || product.categories || 'Sem categoria';
        const barcode = product.code || 'Sem código';
        
        const card = document.createElement('div');
        card.className = 'product-result-card';
        card.onclick = () => selectProductFromSearch(product, index);
        
        card.innerHTML = `
            <div class="product-name">${brand ? brand + ' - ' : ''}${productName}</div>
            <div class="product-category">${category.split(',')[0].trim()}</div>
            <div class="product-brand" style="font-size: 11px; color: #666;">Código: <span class="product-barcode">${barcode}</span></div>
        `;
        
        resultsContainer.appendChild(card);
    });
    
    resultsDiv.style.display = 'block';
}

// Selecionar produto da busca e preencher formulário
function selectProductFromSearch(product, index) {
    const productName = product.product_name || product.product_name_pt || 'Produto';
    const brand = product.brands || '';
    const category = product.categories_pt || product.categories || 'Alimentos';
    const barcode = product.code || '';
    const description = product.generic_name || product.categories || '';
    
    // Preencher campos do formulário
    document.getElementById('productName').value = `${brand ? brand + ' - ' : ''}${productName}`.trim();
    document.getElementById('productBarcode').value = barcode;
    document.getElementById('productBarcode').style.backgroundColor = '#d1fae5';
    document.getElementById('productBarcode').style.color = '#065f46';
    document.getElementById('productBarcode').style.fontWeight = 'bold';
    
    // Auto-criar e selecionar categoria
    const categorySelect = document.getElementById('productCategory');
    if (categorySelect) {
        const categoryName = category.split(',')[0].trim();
        
        try {
            const categories = getCategories();
            let categoryId = null;
            
            // Buscar categoria existente
            const existingCategory = categories.find(cat => 
                cat.name.toLowerCase() === categoryName.toLowerCase()
            );
            
            if (existingCategory) {
                categoryId = existingCategory.id;
            } else {
                // Criar nova categoria
                const newCategory = {
                    id: Date.now().toString(),
                    name: categoryName,
                    description: `Categoria auto-criada ao pesquisar: ${productName}`
                };
                
                categories.push(newCategory);
                saveCategories(categories);
                categoryId = newCategory.id;
                
                // Recarregar opções de categoria
                loadCategories();
            }
            
            // Selecionar a categoria
            categorySelect.value = categoryId;
        } catch (e) {
            console.error('Erro ao processar categoria:', e);
        }
    }
    
    // Preencher quantidade padrão
    const quantityField = document.getElementById('productQuantity');
    if (quantityField) {
        quantityField.value = '1';
    }
    
    // Preencher descrição se disponível
    const descriptionField = document.getElementById('productDescription');
    if (descriptionField && description) {
        descriptionField.value = description;
    }
    
    // Limpar busca
    document.getElementById('searchProductInput').value = '';
    document.getElementById('searchResults').style.display = 'none';
    document.getElementById('searchNoResults').style.display = 'none';
    
    // Fazer scroll para o formulário
    const productForm = document.getElementById('addProductForm');
    if (productForm) {
        productForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    
    // Feedback visual
    const alert = document.getElementById('alertProduto');
    if (alert) {
        alert.className = 'alert success';
        alert.textContent = `✅ Produto "${productName}" carregado! Preencha os preços e confirme.`;
        setTimeout(() => {
            alert.textContent = '';
            alert.className = '';
        }, 4000);
    }
}
