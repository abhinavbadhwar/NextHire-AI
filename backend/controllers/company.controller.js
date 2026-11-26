const Company = require('../models/Company');
const Job = require('../models/Job');
const { httpError } = require('../utils/status');

exports.mine = async (req, res) => res.json(await Company.findOne({ owner: req.user._id }));

exports.save = async (req, res) => {
  const { name, industry = '', size = '', website = '', location = '', about = '' } = req.body;
  if (!name?.trim()) throw httpError(400, 'Company name is required.');
  const company = await Company.findOneAndUpdate({ owner: req.user._id }, { name: name.trim(), industry, size, website, location, about, owner: req.user._id }, { upsert: true, new: true, setDefaultsOnInsert: true });
  await Job.updateMany({ recruiter: req.user._id }, { company: company.name, companyRef: company._id });
  res.json(company);
};

// Students: every company with how many jobs it has open
exports.list = async (req, res) => {
  const companies = await Company.find().lean();
  const counts = await Job.aggregate([{ $match: { status: 'open' } }, { $group: { _id: '$companyRef', open: { $sum: 1 } } }]);
  res.json(companies.map(c => ({ ...c, openJobs: counts.find(x => String(x._id) === String(c._id))?.open || 0 })).sort((a, b) => b.openJobs - a.openJobs));
};
