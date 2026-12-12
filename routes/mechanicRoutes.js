const express = require('express');
const {
    createMechanic,
    getAllMechanics,
    getAvailibleMechanics,
    deleteMechanic
} = require('../controllers/mechanicController');
const { verifyAdmin } = require('../middlewares/authMiddlewares');

const mechanicRouter = express.Router();

mechanicRouter.use(verifyAdmin);

mechanicRouter.post('/', createMechanic);
mechanicRouter.get('/', getAllMechanics);
mechanicRouter.get('/availible', getAvailibleMechanics);
mechanicRouter.delete('/:id', deleteMechanic);

module.exports = mechanicRouter;