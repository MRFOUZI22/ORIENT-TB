import React, { useState, useRef, useEffect } from 'react';
import { Menu, MenuItem, ListItemIcon, ListItemText } from '@mui/material';
import { Copy, Clipboard, Scissors } from 'lucide-react';
import { toast } from 'react-toastify';

const ContextMenuInput = ({ 
  children, 
  value, 
  onChange, 
  onCopy, 
  onPaste, 
  onCut,
  disabled = false,
  className = "",
  ...props 
}) => {
  const [contextMenu, setContextMenu] = useState(null);
  const [internalValue, setInternalValue] = useState('');
  const inputRef = useRef(null);

  // Handle both controlled and uncontrolled inputs
  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;

  useEffect(() => {
    // Initialize internal value for uncontrolled inputs
    if (!isControlled && inputRef.current) {
      setInternalValue(inputRef.current.value || inputRef.current.defaultValue || '');
    }
  }, [isControlled]);

  const handleContextMenu = (event) => {
    if (disabled) return;
    
    event.preventDefault();
    setContextMenu({
      mouseX: event.clientX + 2,
      mouseY: event.clientY - 6,
    });
  };

  const handleCloseContextMenu = () => {
    setContextMenu(null);
  };

  const handleCopy = async () => {
    try {
      const input = inputRef.current;
      let textToCopy = '';
      
      if (input) {
        input.focus();
        const selectedText = getSelectedText();
        textToCopy = selectedText || input.value || currentValue || '';
      } else {
        textToCopy = currentValue || '';
      }
      
      if (textToCopy) {
        await navigator.clipboard.writeText(textToCopy);
        toast.success('Texte copié');
        if (onCopy) onCopy(textToCopy);
      }
    } catch (error) {
      console.error('Erreur lors de la copie:', error);
      toast.error('Erreur lors de la copie');
    }
    handleCloseContextMenu();
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        const input = inputRef.current;
        if (input) {
          // Focus the input first to ensure selection properties are available
          input.focus();
          
          const start = input.selectionStart || 0;
          const end = input.selectionEnd || 0;
          const inputCurrentValue = input.value || currentValue || '';
          const newValue = inputCurrentValue.substring(0, start) + text + inputCurrentValue.substring(end);
          
          // Update the input value directly
          input.value = newValue;
          
          // Trigger change event for form handling
          const changeEvent = new Event('input', { bubbles: true });
          input.dispatchEvent(changeEvent);
          
          // Update through onChange handler if available
          if (onChange) {
            const syntheticEvent = {
              target: { 
                value: newValue,
                name: input.name,
                type: input.type
              }
            };
            onChange(syntheticEvent);
          } else if (!isControlled) {
            // Update internal state for uncontrolled inputs
            setInternalValue(newValue);
          }
          
          // Set cursor position after paste
          setTimeout(() => {
            if (input) {
              input.focus();
              const newCursorPosition = start + text.length;
              input.setSelectionRange(newCursorPosition, newCursorPosition);
            }
          }, 10);
        }
        
        toast.success('Texte collé');
        if (onPaste) onPaste(text);
      }
    } catch (error) {
      console.error('Erreur lors du collage:', error);
      toast.error('Erreur lors du collage');
    }
    handleCloseContextMenu();
  };

  const handleCut = async () => {
    try {
      const input = inputRef.current;
      let textToCut = '';
      let newValue = '';
      
      if (input) {
        input.focus();
        const selectedText = getSelectedText();
        const inputCurrentValue = input.value || currentValue || '';
        
        if (selectedText) {
          // Cut selected text
          textToCut = selectedText;
          const start = input.selectionStart || 0;
          const end = input.selectionEnd || 0;
          newValue = inputCurrentValue.substring(0, start) + inputCurrentValue.substring(end);
        } else {
          // Cut entire value
          textToCut = inputCurrentValue;
          newValue = '';
        }
      } else {
        textToCut = currentValue || '';
        newValue = '';
      }
      
      if (textToCut) {
        await navigator.clipboard.writeText(textToCut);
        
        if (input) {
          // Update the input value directly
          input.value = newValue;
          
          // Trigger change event for form handling
          const changeEvent = new Event('input', { bubbles: true });
          input.dispatchEvent(changeEvent);
        }
        
        if (onChange) {
          const syntheticEvent = {
            target: { 
              value: newValue,
              name: input?.name,
              type: input?.type
            }
          };
          onChange(syntheticEvent);
        } else if (!isControlled) {
          // Update internal state for uncontrolled inputs
          setInternalValue(newValue);
        }
        
        setTimeout(() => {
          if (input) {
            input.focus();
            const cursorPosition = input.selectionStart || 0;
            input.setSelectionRange(cursorPosition, cursorPosition);
          }
        }, 10);
        
        toast.success('Texte coupé');
        if (onCut) onCut(textToCut);
      }
    } catch (error) {
      console.error('Erreur lors de la coupe:', error);
      toast.error('Erreur lors de la coupe');
    }
    handleCloseContextMenu();
  };

  const getSelectedText = () => {
    const input = inputRef.current;
    if (input && typeof input.selectionStart === 'number' && typeof input.selectionEnd === 'number') {
      if (input.selectionStart !== input.selectionEnd) {
        return input.value.substring(input.selectionStart, input.selectionEnd);
      }
    }
    return '';
  };

  const hasSelection = () => {
    const input = inputRef.current;
    if (input && typeof input.selectionStart === 'number' && typeof input.selectionEnd === 'number') {
      return input.selectionStart !== input.selectionEnd;
    }
    return false;
  };

  const hasValue = () => {
    const input = inputRef.current;
    const inputValue = input?.value || currentValue || '';
    return inputValue.length > 0;
  };

  // Clone the child element and add our props
  const childElement = React.cloneElement(children, {
    ...props,
    ref: inputRef,
    ...(isControlled ? { value, onChange } : {}),
    onContextMenu: handleContextMenu,
    className: `${children.props.className || ''} ${className}`.trim(),
  });

  return (
    <>
      {childElement}
      
      <Menu
        open={contextMenu !== null}
        onClose={handleCloseContextMenu}
        anchorReference="anchorPosition"
        anchorPosition={
          contextMenu !== null
            ? { top: contextMenu.mouseY, left: contextMenu.mouseX }
            : undefined
        }
        slotProps={{
          paper: {
            sx: {
              minWidth: 160,
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
            }
          }
        }}
      >
        <MenuItem 
          onClick={handleCopy} 
          disabled={!hasValue() && !hasSelection()}
          sx={{ py: 1.5, px: 2 }}
        >
          <ListItemIcon>
            <Copy className="w-4 h-4" />
          </ListItemIcon>
          <ListItemText 
            primary="Copier" 
            primaryTypographyProps={{ fontSize: '0.875rem', fontWeight: 500 }}
          />
        </MenuItem>
        
        <MenuItem 
          onClick={handlePaste} 
          sx={{ py: 1.5, px: 2 }}
        >
          <ListItemIcon>
            <Clipboard className="w-4 h-4" />
          </ListItemIcon>
          <ListItemText 
            primary="Coller" 
            primaryTypographyProps={{ fontSize: '0.875rem', fontWeight: 500 }}
          />
        </MenuItem>
        
        <MenuItem 
          onClick={handleCut} 
          disabled={!hasValue() && !hasSelection()}
          sx={{ py: 1.5, px: 2 }}
        >
          <ListItemIcon>
            <Scissors className="w-4 h-4" />
          </ListItemIcon>
          <ListItemText 
            primary="Couper" 
            primaryTypographyProps={{ fontSize: '0.875rem', fontWeight: 500 }}
          />
        </MenuItem>
      </Menu>
    </>
  );
};

export default ContextMenuInput;