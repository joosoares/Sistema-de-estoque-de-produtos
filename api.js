// Arquivo de API para futuras funcionalidades
// Por enquanto, usando localStorage para persistência de dados

const API = {
    // Funções auxiliares podem ser adicionadas aqui
    getStoredData: (key) => {
        return JSON.parse(localStorage.getItem(key)) || [];
    },
    
    setStoredData: (key, data) => {
        localStorage.setItem(key, JSON.stringify(data));
    },
    
    clearStorage: () => {
        localStorage.clear();
    }
};
