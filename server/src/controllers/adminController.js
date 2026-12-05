const adminService = require('../services/adminService');

async function getDashboard(req, res, next) {
  try {
    const stats = await adminService.getDashboardStats();
    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getDashboard,
};

