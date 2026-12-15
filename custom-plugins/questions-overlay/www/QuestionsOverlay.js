var exec = require('cordova/exec');

module.exports = {
    show: function(success, error) {
        exec(success, error, 'QuestionsOverlay', 'show', []);
    },
    hide: function(success, error) {
        exec(success, error, 'QuestionsOverlay', 'hide', []);
    },
    requestPermission: function(success, error) {
        exec(success, error, 'QuestionsOverlay', 'requestPermission', []);
    }
};
