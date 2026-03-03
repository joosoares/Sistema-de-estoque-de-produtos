// Barcode Scanner Module using ZXing
const { BrowserMultiFormatReader, NotFoundException } = ZXing;

let codeReader = null;
let videoStream = null;
let currentCameraIndex = 0;
let availableCameras = [];
let scanTimeout = null;
let lastScannedCode = null;
let scannerMode = 'product';
let barcodeBuffer = '';
let lastKeyTime = 0;
let isScanning = false;

// Função para abrir o scanner de código de barras
function openBarcodeScanner(mode = 'product') {
    scannerMode = mode;
    lastScannedCode = null;
    barcodeBuffer = '';
    isScanning = true;
    
    const modal = document.getElementById('barcodeModal');
    modal.classList.add('active');
    
    const result = document.getElementById('barcodeResult');
    result.classList.remove('show');
    result.textContent = '';
    
    // Inicializar ZXing
    if (!codeReader) {
        codeReader = new BrowserMultiFormatReader();
    }
    
    // Iniciar câmera
    setTimeout(() => {
        startBarcodeScanner();
        setupKeyboardScanner();
    }, 100);
}

// Função para configurar scanner de hardware (via teclado)
function setupKeyboardScanner() {
    document.addEventListener('keydown', function handleBarcodeKeypress(e) {
        if (!isScanning) return;
        
        // Apenas processar quando modal está aberta
        const modal = document.getElementById('barcodeModal');
        if (!modal || !modal.classList.contains('active')) return;
        
        const now = Date.now();
        
        // Se mais de 100ms passou desde o último caractere, limpar buffer
        if (now - lastKeyTime > 100) {
            barcodeBuffer = '';
        }
        
        lastKeyTime = now;
        
        // Enter encerra a leitura
        if (e.key === 'Enter' && barcodeBuffer.length > 0) {
            e.preventDefault();
            
            if (validateBarcode(barcodeBuffer)) {
                fillProductInfo(barcodeBuffer);
                showBarcodeResult(`✅ Lido pelo scanner: ${barcodeBuffer}`, 'success');
                
                isScanning = false;
                setTimeout(() => {
                    closeBarcodeScanner();
                }, 2000);
            } else {
                showBarcodeResult(`⚠️ Código inválido: ${barcodeBuffer}`, 'error');
                barcodeBuffer = '';
            }
            
            return;
        }
        
        // Números e caracteres válidos
        if (/[0-9a-zA-Z\-]/.test(e.key)) {
            barcodeBuffer += e.key;
            
            // Se atingiu tamanho típico de código de barras
            if (barcodeBuffer.length >= 8) {
                showBarcodeResult(`📥 Lendo: ${barcodeBuffer}...`, 'success');
            }
        }
    });
}

// Função para fechar o scanner
function closeBarcodeScanner() {
    const modal = document.getElementById('barcodeModal');
    modal.classList.remove('active');
    
    isScanning = false;
    
    // Parar a câmera
    if (videoStream) {
        videoStream.getTracks().forEach(track => {
            try {
                track.stop();
            } catch (e) {}
        });
        videoStream = null;
    }
    
    if (scanTimeout) {
        cancelAnimationFrame(scanTimeout);
        scanTimeout = null;
    }
    
    if (codeReader) {
        try {
            codeReader.reset();
        } catch (e) {}
    }
    
    barcodeBuffer = '';
}

// Função para trocar câmera
function switchCamera() {
    if (!availableCameras.length) return;
    
    isScanning = false;
    
    if (videoStream) {
        videoStream.getTracks().forEach(track => {
            try {
                track.stop();
            } catch (e) {}
        });
        videoStream = null;
    }
    
    if (scanTimeout) {
        cancelAnimationFrame(scanTimeout);
        scanTimeout = null;
    }
    
    currentCameraIndex = (currentCameraIndex + 1) % availableCameras.length;
    
    showBarcodeResult(`🔄 Trocando de câmera...`, 'success');
    
    setTimeout(() => {
        isScanning = true;
        startBarcodeScanner();
    }, 500);
}

// Função para iniciar o scanner com ZXing
async function startBarcodeScanner() {
    const video = document.getElementById('barcode-video');
    
    if (!video) {
        console.error('Video element not found');
        showBarcodeResult('❌ Elemento de vídeo não encontrado', 'error');
        return;
    }
    
    // Aguardar ZXing estar disponível
    if (typeof ZXing === 'undefined') {
        showBarcodeResult('⏳ Carregando biblioteca de código de barras...', 'success');
        setTimeout(startBarcodeScanner, 1000);
        return;
    }
    
    try {
        showBarcodeResult('⏳ Acessando câmera...', 'success');
        
        // Buscar câmeras disponíveis
        const devices = await navigator.mediaDevices.enumerateDevices();
        availableCameras = devices.filter(device => device.kind === 'videoinput');
        
        if (availableCameras.length === 0) {
            showBarcodeResult('❌ Nenhuma câmera encontrada no dispositivo', 'error');
            return;
        }
        
        // Selecionar câmera (preferir câmara traseira)
        let selectedDeviceId = availableCameras[0].deviceId;
        
        // Buscar câmera traseira (ambiente)
        const backCamera = availableCameras.find(camera => {
            const label = camera.label.toLowerCase();
            return label.includes('back') || label.includes('rear') || label.includes('environment');
        });
        
        if (backCamera) {
            selectedDeviceId = backCamera.deviceId;
            currentCameraIndex = availableCameras.indexOf(backCamera);
        }
        
        console.log('Iniciando scanner com dispositivo:', selectedDeviceId);
        
        // Criar novo reader se necessário
        if (!codeReader) {
            codeReader = new BrowserMultiFormatReader();
        }
        
        // Iniciar decodificação com ZXing
        const result = await codeReader.decodeFromVideoDevice(
            selectedDeviceId,
            'barcode-video',
            (result, error) => {
                if (result && isScanning) {
                    const barcode = result.text;
                    
                    if (barcode && barcode.length >= 6) {
                        lastScannedCode = barcode;
                        fillProductInfo(barcode);
                        showBarcodeResult(`✅ Código lido: ${barcode}`, 'success');
                        
                        isScanning = false;
                        
                        // Fechar após 2 segundos
                        setTimeout(() => {
                            closeBarcodeScanner();
                        }, 2000);
                    }
                }
                
                if (error && !(error instanceof NotFoundException)) {
                    // Silenciar erros de "não encontrado"
                }
            }
        );
        
        showBarcodeResult('✓ Câmera ativada - Aproxime o código de barras', 'success');
        
    } catch (error) {
        console.error('Erro ao acessar a câmera:', error);
        
        let mensagem = 'Erro ao acessar a câmera. ';
        
        if (error.name === 'NotAllowedError') {
            mensagem += 'Permissão de câmera negada. Permita o acesso nos settings do navegador.';
        } else if (error.name === 'NotFoundError') {
            mensagem += 'Nenhuma câmera detectada.';
        } else if (error.name === 'NotReadableError') {
            mensagem += 'Câmera já está em uso por outro aplicativo.';
        } else {
            mensagem += error.message || 'Erro desconhecido';
        }
        
        showBarcodeResult(`❌ ${mensagem}`, 'error');
    }
}

// Preencher informações do produto
async function fillProductInfo(barcode) {
    const productBarcodeInput = document.getElementById('productBarcode');
    
    if (!productBarcodeInput) return;
    
    productBarcodeInput.value = barcode;
    productBarcodeInput.style.backgroundColor = '#d1fae5';
    productBarcodeInput.style.color = '#065f46';
    productBarcodeInput.style.fontWeight = 'bold';
    
    showBarcodeResult(`🔍 Buscando dados do produto...`, 'success');
    
    // Primeiro: buscar no sistema local
    if (typeof getProducts === 'function') {
        try {
            const products = getProducts();
            const foundProduct = products.find(p => p.barcode && p.barcode.toString() === barcode.toString());
            
            if (foundProduct) {
                fillProductForm(foundProduct);
                showBarcodeResult(`📦 Produto encontrado no sistema: ${foundProduct.name}`, 'success');
                return;
            }
        } catch (e) {
            console.error('Erro ao buscar produto local:', e);
        }
    }
    
    // Segundo: buscar na API Open Food Facts (banco de dados mundial)
    try {
        showBarcodeResult(`🌐 Buscando na base de dados internacional...`, 'success');
        
        const response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`);
        const data = await response.json();
        
        if (data.status === 1 && data.product) {
            const product = data.product;
            
            // Extrair informações
            const productName = product.product_name || product.product_name_pt || 'Produto';
            const brand = product.brands || '';
            const category = product.categories_pt || product.categories || 'Alimentos';
            const description = product.generic_name || product.categories || '';
            
            // Preencher o formulário automaticamente
            fillProductFormFromAPI({
                barcode: barcode,
                name: `${brand ? brand + ' - ' : ''}${productName}`.trim(),
                category: category.split(',')[0].trim(), // Primeira categoria
                description: description,
                image: product.image_front_url || ''
            });
            
            showBarcodeResult(`✅ Produto encontrado: ${productName}`, 'success');
        } else {
            showBarcodeResult(`📥 Código não encontrado na base. Complete o cadastro manualmente.`, 'success');
        }
    } catch (error) {
        console.error('Erro ao consultar API:', error);
        showBarcodeResult(`📥 Não foi possível buscar dados. Digite manualmente.`, 'success');
    }
}

// Preencher formulário com dados do sistema local
function fillProductForm(foundProduct) {
    document.getElementById('productName').value = foundProduct.name || '';
    
    const quantityField = document.getElementById('productQuantity');
    const categorySelect = document.getElementById('productCategory');
    const supplierSelect = document.getElementById('productSupplier');
    const costPrice = document.getElementById('productPrice');
    const salePrice = document.getElementById('productSalePrice');
    
    if (quantityField && foundProduct.quantity) {
        quantityField.value = foundProduct.quantity;
    }
    
    if (categorySelect && foundProduct.categoryId) {
        categorySelect.value = foundProduct.categoryId;
    }
    
    if (supplierSelect && foundProduct.supplierId) {
        supplierSelect.value = foundProduct.supplierId;
    }
    
    if (costPrice && foundProduct.costPrice) {
        costPrice.value = foundProduct.costPrice;
    }
    
    if (salePrice && foundProduct.salePrice) {
        salePrice.value = foundProduct.salePrice;
    }
}

// Preencher formulário com dados da API
function fillProductFormFromAPI(apiData) {
    // Preencher nome do produto
    document.getElementById('productName').value = apiData.name;
    document.getElementById('productBarcode').value = apiData.barcode;
    
    // Auto-criar categoria se não existir
    const categorySelect = document.getElementById('productCategory');
    
    if (categorySelect && typeof getCategories === 'function' && typeof saveCategories === 'function') {
        try {
            const categories = getCategories();
            let categoryId = null;
            
            // Buscar categoria existente
            const existingCategory = categories.find(cat => 
                cat.name.toLowerCase() === apiData.category.toLowerCase()
            );
            
            if (existingCategory) {
                categoryId = existingCategory.id;
            } else {
                // Criar nova categoria
                const newCategory = {
                    id: Date.now().toString(),
                    name: apiData.category,
                    description: `Categoria auto-criada ao escanear: ${apiData.name}`
                };
                
                categories.push(newCategory);
                saveCategories(categories);
                categoryId = newCategory.id;
                
                showBarcodeResult(`✨ Categoria "${apiData.category}" criada automaticamente!`, 'success');
            }
            
            // Selecionar a categoria
            categorySelect.value = categoryId;
            
            // Recarregar opções da categoria se necessário
            if (typeof loadCategories === 'function') {
                loadCategories();
            }
        } catch (e) {
            console.error('Erro ao processar categoria:', e);
        }
    }
    
    // Preencher quantidade padrão
    const quantityField = document.getElementById('productQuantity');
    if (quantityField) {
        quantityField.value = '1';
    }
    
    // Adicionar nota com informações da API
    const notes = document.getElementById('productDescription');
    if (notes && apiData.description) {
        notes.value = apiData.description;
    }
}

// Mostrar resultado do scanner
function showBarcodeResult(message, type = 'success') {
    const result = document.getElementById('barcodeResult');
    
    if (!result) return;
    
    result.textContent = message;
    result.classList.add('show');
    
    if (type === 'error') {
        result.style.background = '#fee2e2';
        result.style.borderLeftColor = '#ff3b30';
        result.style.color = '#7f1d1d';
    } else {
        result.style.background = '#d1fae5';
        result.style.borderLeftColor = '#34c759';
        result.style.color = '#065f46';
    }
}

// Validar código de barras
function validateBarcode(code) {
    // EAN-13, EAN-8, Code128, Code39, UPC-A
    const patterns = [
        /^\d{13}$/, // EAN-13
        /^\d{12}$/, // UPC-A
        /^\d{8}$/,  // EAN-8
        /^[0-9A-Z\-\.\ ]{6,}$/ // Code128/Code39
    ];
    
    return patterns.some(pattern => pattern.test(code));
}

// Limpar ao fechar a página
window.addEventListener('beforeunload', () => {
    isScanning = false;
    if (codeReader) {
        try {
            codeReader.reset();
        } catch (e) {}
    }
    if (videoStream) {
        videoStream.getTracks().forEach(track => {
            try {
                track.stop();
            } catch (e) {}
        });
    }
});
