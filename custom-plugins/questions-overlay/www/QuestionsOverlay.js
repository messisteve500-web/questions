var exec = require('cordova/exec');

module.exports = {
    checkPermission: function(success, error) {
        exec(success, error, 'QuestionsOverlay', 'checkPermission', []);
    },
    show: function(success, error) {
        exec(success, error, 'QuestionsOverlay', 'show', []);
    },

    hide: function(success, error) {
        exec(success, error, 'QuestionsOverlay', 'hide', []);
    },

    update: function(question, answers, success, error) {
        exec(success, error, 'QuestionsOverlay', 'update',
            [question, answers]);
    },

    updateText: function(text, success, error) {
        exec(success, error, 'QuestionsOverlay', 'updateText',
            [text]);
    },

    setRobot: function(robot, success, error) {
        exec(success, error, 'QuestionsOverlay', 'setRobot', [robot]);
    },
    requestPermission: function(success, error) {
        exec(success, error, 'QuestionsOverlay',
            'requestPermission', []);
    }
};
