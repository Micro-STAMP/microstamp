UPDATE control_action_contributions
SET process_model_flaw = REPLACE(process_model_flaw, '"nurse believed that the immunosuppression', '"The nurse believed that the immunosuppression'),
    questions = REPLACE(questions, 'handoff from the SICU staff', 'handoff from the CICU staff')
WHERE id = 'c407973d-18d0-4e03-85cb-b7a098c258c6';
