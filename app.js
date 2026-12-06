(() => {
    const form = document.getElementById('calculator-form');
    const firstInput = document.getElementById('num1');
    const secondInput = document.getElementById('num2');
    const secondField = document.getElementById('second-field');
    const operationSelect = document.getElementById('operation');
    const resultValue = document.getElementById('result-value');
    const resultExpression = document.getElementById('result-expression');
    const statusMessage = document.getElementById('app-status');
    const errorMessage = document.getElementById('app-error');
    const calculateButton = form.querySelector('[type="submit"]');
    const historyList = document.getElementById('history-list');
    const historyEmpty = document.getElementById('history-empty');
    const memoryIndicator = document.getElementById('memory-indicator');
    const historyKey = 'prism.history.v1';
    const memoryKey = 'prism.memory.v1';
    const binaryOperations = new Set(['add', 'sub', 'mul', 'div', 'mod', 'pow']);
    let activeInput = firstInput;
    let historyItems = [];
    let memoryValue = null;

    function setStatus(message) {
        statusMessage.textContent = message;
    }

    function setError(message) {
        errorMessage.textContent = message;
        errorMessage.hidden = !message;
    }

    function updateOperandVisibility() {
        const isBinary = binaryOperations.has(operationSelect.value);
        secondField.hidden = !isBinary;
        secondInput.required = isBinary;
        if (!isBinary) {
            secondInput.value = '';
            if (activeInput === secondInput) {
                activeInput = firstInput;
            }
            if (document.activeElement === secondInput) {
                firstInput.focus();
            }
        }
    }

    function renderHistory() {
        historyList.replaceChildren();
        historyEmpty.hidden = historyItems.length > 0;

        historyItems.slice().reverse().forEach((item) => {
            const row = document.createElement('li');
            row.className = 'history-item';

            const recall = document.createElement('button');
            recall.type = 'button';
            recall.className = 'history-recall';
            recall.title = 'Use this result as Value A';

            const expression = document.createElement('span');
            expression.className = 'history-expression';
            expression.textContent = item.expression;

            const result = document.createElement('span');
            result.className = 'history-result';
            result.textContent = item.result;

            recall.append(expression, result);
            recall.addEventListener('click', () => {
                firstInput.value = item.result;
                activeInput = firstInput;
                firstInput.focus();
                setStatus('Previous result copied to Value A.');
            });
            row.append(recall);
            historyList.append(row);
        });
    }

    function saveHistory() {
        try {
            sessionStorage.setItem(historyKey, JSON.stringify(historyItems));
            setStatus('');
        } catch (error) {
            setStatus('Session history is unavailable in this browser; calculations still work.');
        }
    }

    function loadHistory() {
        try {
            const saved = sessionStorage.getItem(historyKey);
            if (saved === null) {
                return;
            }
            const parsed = JSON.parse(saved);
            if (!Array.isArray(parsed)) {
                throw new TypeError('Invalid history format');
            }
            historyItems = parsed.filter((item) =>
                item !== null
                && typeof item === 'object'
                && typeof item.expression === 'string'
                && typeof item.result === 'string'
                && item.expression.length <= 256
                && item.result.length <= 128
            ).slice(-12);
        } catch (error) {
            setStatus('Session history could not be loaded; clear it to start a fresh list.');
        }
    }

    function renderMemory() {
        memoryIndicator.textContent = memoryValue === null ? 'EMPTY' : 'STORED';
    }

    function loadMemory() {
        try {
            const saved = sessionStorage.getItem(memoryKey);
            if (saved !== null && saved !== '') {
                const parsed = Number(saved);
                if (Number.isFinite(parsed)) {
                    memoryValue = parsed;
                } else {
                    setStatus('Saved memory was invalid and has been ignored.');
                }
            }
        } catch (error) {
            setStatus('Session memory is unavailable in this browser; calculations still work.');
        }
        renderMemory();
    }

    function storeMemory() {
        try {
            if (memoryValue === null) {
                sessionStorage.removeItem(memoryKey);
            } else {
                sessionStorage.setItem(memoryKey, String(memoryValue));
            }
            setStatus('');
        } catch (error) {
            setStatus('Session memory could not be saved in this browser.');
        }
        renderMemory();
    }

    function insertAtCursor(value) {
        if (!activeInput || activeInput.disabled) {
            activeInput = firstInput;
        }
        const start = activeInput.selectionStart ?? activeInput.value.length;
        const end = activeInput.selectionEnd ?? activeInput.value.length;
        const updated = activeInput.value.slice(0, start) + value + activeInput.value.slice(end);
        if (updated.length > activeInput.maxLength) {
            setStatus('Value is at the maximum supported length.');
            return;
        }
        activeInput.setRangeText(value, start, end, 'end');
        activeInput.focus();
        activeInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function deleteAtCursor() {
        if (!activeInput) {
            return;
        }
        const start = activeInput.selectionStart ?? activeInput.value.length;
        const end = activeInput.selectionEnd ?? activeInput.value.length;
        if (start === 0 && end === 0) {
            return;
        }
        activeInput.setRangeText('', start === end ? start - 1 : start, end, 'end');
        activeInput.focus();
        activeInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function clearInputs() {
        firstInput.value = '';
        secondInput.value = '';
        resultValue.textContent = 'Ready';
        resultExpression.textContent = 'Enter values to begin';
        setError('');
        setStatus('');
        firstInput.focus();
    }

    [firstInput, secondInput].forEach((input) => {
        input.addEventListener('focus', () => {
            activeInput = input;
        });
    });

    operationSelect.addEventListener('change', updateOperandVisibility);

    document.querySelectorAll('[data-value]').forEach((button) => {
        button.addEventListener('click', () => insertAtCursor(button.dataset.value));
    });

    document.querySelectorAll('[data-operation]').forEach((button) => {
        button.addEventListener('click', () => {
            operationSelect.value = button.dataset.operation;
            updateOperandVisibility();
            operationSelect.focus();
        });
    });

    document.querySelectorAll('[data-action]').forEach((button) => {
        button.addEventListener('click', () => {
            if (button.dataset.action === 'clear') {
                clearInputs();
            } else if (button.dataset.action === 'backspace') {
                deleteAtCursor();
            } else if (button.dataset.action === 'sign') {
                const value = activeInput.value;
                activeInput.value = value.startsWith('-') ? value.slice(1) : `-${value}`;
                activeInput.focus();
                activeInput.setSelectionRange(activeInput.value.length, activeInput.value.length);
            }
        });
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        setError('');
        setStatus('');
        if (!form.reportValidity()) {
            return;
        }

        calculateButton.disabled = true;
        calculateButton.querySelector('span').textContent = 'Calculating…';
        try {
            const response = await fetch(form.action, {
                method: 'POST',
                body: new FormData(form),
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
                cache: 'no-store'
            });
            let payload;
            try {
                payload = await response.json();
            } catch (error) {
                throw new Error('The calculator returned an unreadable response.');
            }
            if (!response.ok || !payload.ok) {
                setError(payload.error || 'The calculation could not be completed.');
                return;
            }

            resultValue.textContent = payload.result;
            resultExpression.textContent = `${payload.expression} =`;
            historyItems.push({ expression: payload.expression, result: payload.result });
            historyItems = historyItems.slice(-12);
            renderHistory();
            saveHistory();
        } catch (error) {
            setError(error instanceof Error ? error.message : 'The calculator could not be reached.');
        } finally {
            calculateButton.disabled = false;
            calculateButton.querySelector('span').textContent = 'Calculate';
        }
    });

    document.querySelectorAll('[data-memory]').forEach((button) => {
        button.addEventListener('click', () => {
            const action = button.dataset.memory;
            if (action === 'clear') {
                memoryValue = null;
                storeMemory();
                return;
            }
            if (action === 'recall') {
                if (memoryValue === null) {
                    setStatus('Memory is empty.');
                    return;
                }
                insertAtCursor(String(memoryValue));
                return;
            }

            const currentResult = Number(resultValue.textContent);
            if (!Number.isFinite(currentResult) || resultValue.textContent === 'Ready') {
                setStatus('Calculate a result before using memory.');
                return;
            }
            const currentMemory = memoryValue ?? 0;
            memoryValue = action === 'add'
                ? currentMemory + currentResult
                : currentMemory - currentResult;
            if (!Number.isFinite(memoryValue)) {
                memoryValue = null;
                setStatus('Memory limit reached; memory was cleared.');
            }
            storeMemory();
        });
    });

    document.getElementById('clear-history').addEventListener('click', () => {
        historyItems = [];
        renderHistory();
        try {
            sessionStorage.removeItem(historyKey);
            setStatus('Session history cleared.');
        } catch (error) {
            setStatus('History was cleared from view, but browser storage could not be updated.');
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) {
            return;
        }
        const operationKeys = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div' };
        if (operationKeys[event.key]) {
            operationSelect.value = operationKeys[event.key];
            updateOperandVisibility();
            operationSelect.focus();
        }
    });

    loadHistory();
    renderHistory();
    loadMemory();
    updateOperandVisibility();
})();
