import React, { useState } from 'react';
import { ChromePicker } from 'react-color';
import rgbHex from 'rgb-hex';
import './color-picker.css';

const ColorPicker = ({ label, name, value, onChange }) => {
  const [color, setColor] = useState(value ?? '#FFFFFF');
  const [isPickerVisible, setIsPickerVisible] = useState(false);

  const updateColor = (color) => {
    const hexColor = `#${rgbHex(
      color.rgb.r,
      color.rgb.g,
      color.rgb.b,
      color.rgb.a,
    )}`;

    setColor(hexColor);
    onChange({ target: { name, value: hexColor } });
  };
  const displayPicker = () => {
    setIsPickerVisible(true);
  };
  const hidePicker = () => {
    setIsPickerVisible(false);
  };

  return (
    <div className="color-picker">
      {isPickerVisible && (
        <div className="close-picker-button" onClick={hidePicker} />
      )}
      <p className="label">{label}</p>
      <button
        type="button"
        className="open-picker-button"
        style={{ backgroundColor: color }}
        onClick={displayPicker}
      >
        {isPickerVisible && (
          <ChromePicker
            className="picker"
            color={color}
            onChange={updateColor}
          />
        )}
      </button>
    </div>
  );
};

export default ColorPicker;
