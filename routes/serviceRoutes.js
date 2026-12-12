const express = require('express');
const {
    retrieveAllServices,
    getLastViewedService,
    retrieveServiceById,
    createService,
    updateService,
    deleteService
} = require('../controllers/serviceController');
const { verifyAdmin } = require('../middlewares/authMiddlewares');

const serviceRouter = express.Router();


serviceRouter.get('/', retrieveAllServices);
serviceRouter.get('/last-viewed', getLastViewedService);
serviceRouter.get('/:id', retrieveServiceById);


serviceRouter.post('/', verifyAdmin, createService);
serviceRouter.put('/:id', verifyAdmin, updateService);
serviceRouter.delete('/:id', verifyAdmin, deleteService);

module.exports = serviceRouter;