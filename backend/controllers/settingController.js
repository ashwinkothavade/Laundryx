const Setting = require('../models/settingModel');
const logger = require('../utils/logger');

// Admins may create their own named lists from the UI, so keys cannot be a
// fixed set; they are restricted to a plain identifier shape instead.
const KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/;
const MAX_VALUE_LENGTH = 100;

// taxPercent feeds every order total, so one bad entry would break (or
// zero-out) all new orders. It holds exactly one number from 0 to 100.
const isTaxValue = (v) =>
  typeof v === 'string' &&
  v.trim() !== '' &&
  Number.isFinite(Number(v)) &&
  Number(v) >= 0 &&
  Number(v) <= 100;

const checkKey = (req, resp, next) =>
  KEY_PATTERN.test(req.params.key)
    ? next()
    : resp.status(400).json({ message: 'Invalid setting key' });

// @desc    Get all settings (key -> values map)
// @route   GET /settings
// @access  Private (any authenticated user)
const getAllSettings = async (req, resp) => {
  try {
    const settings = await Setting.find();
    const map = settings.reduce((acc, s) => {
      acc[s.key] = s.values;
      return acc;
    }, {});
    return resp.status(200).json({ settings: map });
  } catch (err) {
    logger.error(`getAllSettings error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error fetching settings' });
  }
};

// @desc    Get a single setting's values
// @route   GET /settings/:key
// @access  Private (any authenticated user)
const getSetting = async (req, resp) => {
  try {
    const setting = await Setting.findOne({ key: req.params.key });
    return resp.status(200).json({
      key: req.params.key,
      values: setting ? setting.values : [],
    });
  } catch (err) {
    logger.error(`getSetting error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error fetching setting' });
  }
};

// @desc    Replace a setting's whole values array (creates it if missing)
// @route   PUT /settings/:key
// @access  Private (admin)
const upsertSetting = async (req, resp) => {
  try {
    const { values } = req.body;
    if (!Array.isArray(values)) {
      return resp.status(400).json({ message: 'values must be an array' });
    }
    const cleaned = [
      ...new Set(values.map((v) => String(v).trim()).filter(Boolean)),
    ];
    if (cleaned.some((v) => v.length > MAX_VALUE_LENGTH)) {
      return resp.status(400).json({ message: 'A value is too long' });
    }
    if (
      req.params.key === 'taxPercent' &&
      !(cleaned.length === 1 && isTaxValue(cleaned[0]))
    ) {
      return resp
        .status(400)
        .json({ message: 'taxPercent must be a single number from 0 to 100' });
    }
    const setting = await Setting.findOneAndUpdate(
      { key: req.params.key },
      { values: cleaned },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    return resp.status(200).json({ key: setting.key, values: setting.values });
  } catch (err) {
    logger.error(`upsertSetting error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error saving setting' });
  }
};

// @desc    Append a single value to a setting
// @route   POST /settings/:key
// @access  Private (admin)
const addSettingValue = async (req, resp) => {
  try {
    const value = String(req.body.value || '').trim();
    if (!value) {
      return resp.status(400).json({ message: 'value is required' });
    }
    if (value.length > MAX_VALUE_LENGTH) {
      return resp.status(400).json({ message: 'value is too long' });
    }
    const isTax = req.params.key === 'taxPercent';
    if (isTax && !isTaxValue(value)) {
      return resp
        .status(400)
        .json({ message: 'taxPercent must be a number from 0 to 100' });
    }
    // Tax is single-valued (only the first entry is read), so adding replaces.
    const setting = await Setting.findOneAndUpdate(
      { key: req.params.key },
      isTax ? { $set: { values: [value] } } : { $addToSet: { values: value } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    return resp.status(200).json({ key: setting.key, values: setting.values });
  } catch (err) {
    logger.error(`addSettingValue error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error updating setting' });
  }
};

// @desc    Remove a single value from a setting
// @route   DELETE /settings/:key/:value
// @access  Private (admin)
const removeSettingValue = async (req, resp) => {
  try {
    // Express has already decoded the param; decoding again threw a URIError
    // (a 500) for any value that legitimately contains a '%'.
    const { value } = req.params;
    const setting = await Setting.findOneAndUpdate(
      { key: req.params.key },
      { $pull: { values: value } },
      { new: true }
    );
    if (!setting) {
      return resp.status(404).json({ message: 'Setting not found' });
    }
    return resp.status(200).json({ key: setting.key, values: setting.values });
  } catch (err) {
    logger.error(`removeSettingValue error: ${err.message}`, {
      stack: err.stack,
    });
    return resp.status(500).json({ message: 'Error updating setting' });
  }
};

module.exports = {
  checkKey,
  getAllSettings,
  getSetting,
  upsertSetting,
  addSettingValue,
  removeSettingValue,
};
