import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, X } from 'lucide-react';

const AddressSelect = ({ 
  value, 
  onChange, 
  placeholder = "Sélectionnez une adresse",
  isRequired = false,
  disabled = false,
  className = ""
}) => {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAddress, setSelectedAddress] = useState(null);
  const dropdownRef = useRef(null);

  // Load addresses on component mount
  useEffect(() => {
    loadAddresses();
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Load addresses from API
  const loadAddresses = async () => {
    setLoading(true);
    try {
      const result = await window.api.getAllAddresses();
      if (result && result.success) {
        setAddresses(result.data || []);
      } else {
        console.error('Failed to fetch addresses:', result?.error);
      }
    } catch (error) {
      console.error('Error fetching addresses:', error);
    } finally {
      setLoading(false);
    }
  };

  // Initialize selected address when value changes
  useEffect(() => {
    if (value && addresses.length > 0) {
      const address = addresses.find(addr => addr.id === value);
      if (address) {
        setSelectedAddress(address);
        setSearchTerm(address.description); // Only show description, not code
      }
    } else if (!value) {
      setSelectedAddress(null);
      setSearchTerm('');
    }
  }, [value, addresses]);

  // Filter addresses based on search term
  const filteredAddresses = addresses.filter(address => 
    address.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    address.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Handle address selection
  const handleSelectAddress = (address) => {
    setSelectedAddress(address);
    setSearchTerm(address.description); // Only show description, not code
    setIsOpen(false);
    onChange(address.id);
  };

  // Handle input change
  const handleInputChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    
    // Clear selection if input is empty
    if (!value.trim()) {
      setSelectedAddress(null);
      onChange(null);
    }
    
    // Open dropdown when typing
    setIsOpen(true);
  };

  // Handle input focus
  const handleInputFocus = () => {
    if (!disabled) {
      setIsOpen(true);
    }
  };

  // Clear selection
  const handleClear = () => {
    setSelectedAddress(null);
    setSearchTerm('');
    onChange(null);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <div className="relative">
        <input
          type="text"
          value={searchTerm}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          placeholder={placeholder}
          disabled={disabled}
          required={isRequired}
          className={`w-full px-4 py-2.5 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-colors ${disabled ? 'bg-gray-50 cursor-not-allowed' : 'bg-white'} ${className}`}
        />
        
        {/* Dropdown arrow or clear button */}
        <div className="absolute right-2 top-1/2 transform -translate-y-1/2">
          {selectedAddress ? (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          )}
        </div>
      </div>

      {/* Dropdown */}
      {isOpen && !disabled && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {loading ? (
            <div className="px-4 py-3 text-gray-500 text-sm flex items-center justify-center">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
              Chargement...
            </div>
          ) : filteredAddresses.length === 0 ? (
            <div className="px-4 py-3 text-gray-500 text-sm">
              {searchTerm ? 'Aucune adresse trouvée' : 'Aucune adresse disponible'}
            </div>
          ) : (
            filteredAddresses.map((address) => (
              <div
                key={address.id}
                onClick={() => handleSelectAddress(address)}
                className="px-4 py-3 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-b-0 transition-colors"
              >
                <div className="font-medium text-gray-900">{address.code}</div>
                <div className="text-sm text-gray-600">{address.description}</div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default AddressSelect;
